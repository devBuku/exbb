import { once } from "node:events";
import { generateToken } from "@repo/auth/jwt";
import prisma from "@repo/database/client";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import WebSocket from "ws";
import { clients as serverClients, rooms as serverRooms, wss } from "../index";
import { createWsServer } from "../server";

vi.mock("@repo/database/client", () => ({
  __esModule: true,
  default: {
    user: { findUnique: vi.fn() },
    room: { findUnique: vi.fn() },
    roomMember: { upsert: vi.fn() },
    shape: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    chat: { create: vi.fn() },
  },
}));

const JWT_SECRET = "test-secret";
const TEST_ROOM_ID = 7;
const SHAPE_UUID_1 = "11111111-1111-4111-8111-111111111111";
const SHAPE_UUID_2 = "22222222-2222-4222-8222-222222222222";

type PrismaMock = {
  user: { findUnique: Mock };
  room: { findUnique: Mock };
  roomMember: { upsert: Mock };
  shape: {
    findMany: Mock;
    findUnique: Mock;
    create: Mock;
    update: Mock;
    updateMany: Mock;
  };
  chat: { create: Mock };
};

const db = prisma as unknown as PrismaMock;
const testSockets = new Set<WebSocket>();

interface Client {
  ws: WebSocket;
  nextMessage: (timeoutMs?: number) => Promise<Record<string, unknown>>;
  drain: () => void;
}

let port: number;

function tokenFor(
  userId: string,
  secret = JWT_SECRET,
  expiresIn?: number,
): string {
  return generateToken(
    { userId },
    secret,
    expiresIn !== undefined ? { expiresIn } : undefined,
  );
}

function getPort(server: typeof wss): number {
  const address = server.address();
  if (address && typeof address !== "string") return address.port;
  throw new Error("WebSocket server is not listening");
}

function trackClient(ws: WebSocket): Client {
  const queue: string[] = [];
  const waiters: Array<{
    resolve: (value: string) => void;
    reject: (error: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  ws.on("message", (data) => {
    const value = data.toString();
    const waiter = waiters.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.resolve(value);
    } else {
      queue.push(value);
    }
  });

  return {
    ws,
    async nextMessage(timeoutMs = 2000) {
      const buffered = queue.shift();
      if (buffered !== undefined) {
        return JSON.parse(buffered) as Record<string, unknown>;
      }

      const raw = await new Promise<string>((resolve, reject) => {
        const waiter = {
          resolve,
          reject,
          timer: undefined as unknown as NodeJS.Timeout,
        };
        waiter.timer = setTimeout(() => {
          const index = waiters.indexOf(waiter);
          if (index !== -1) waiters.splice(index, 1);
          reject(
            new Error(`Timed out waiting for a message after ${timeoutMs}ms`),
          );
        }, timeoutMs);
        waiters.push(waiter);
      });
      return JSON.parse(raw) as Record<string, unknown>;
    },
    drain() {
      queue.length = 0;
    },
  };
}

async function connectRaw(
  targetPort: number,
  options?: { cookie?: string; origin?: string },
): Promise<Client> {
  const headers: Record<string, string> = {};
  if (options?.cookie) headers.cookie = options.cookie;
  if (options?.origin) headers.origin = options.origin;

  const ws = new WebSocket(`ws://127.0.0.1:${targetPort}`, { headers });
  ws.on("error", () => {});
  testSockets.add(ws);
  const client = trackClient(ws);
  await once(ws, "open");
  return client;
}

async function connectAuthenticated(
  userId = "alice-id",
  targetPort = port,
): Promise<Client> {
  return connectRaw(targetPort, { cookie: `token=${tokenFor(userId)}` });
}

function send(client: Client, value: unknown): void {
  client.ws.send(JSON.stringify(value));
}

async function expectNoMessage(client: Client): Promise<void> {
  await expect(client.nextMessage(100)).rejects.toThrow(/Timed out/);
}

async function joinRoom(client: Client, roomId = "general") {
  send(client, { type: "join_room", roomId });
  const msg = await client.nextMessage();
  expect(msg.type).toBe("joined");
  return msg;
}

const sampleRect = {
  type: "rect" as const,
  x: 10,
  y: 20,
  w: 100,
  h: 50,
  stroke: "#6366f1",
  strokeWidth: 3,
};

beforeAll(async () => {
  if (!wss.address()) await once(wss, "listening");
  port = getPort(wss);
});

beforeEach(() => {
  db.user.findUnique.mockReset().mockResolvedValue({ username: "Alice" });
  db.room.findUnique.mockReset().mockResolvedValue({
    id: TEST_ROOM_ID,
    slug: "general",
  });
  db.roomMember.upsert.mockReset().mockResolvedValue({});
  db.shape.findMany.mockReset().mockResolvedValue([]);
  db.shape.findUnique.mockReset().mockResolvedValue(null);
  db.shape.create.mockReset().mockImplementation(async ({ data }) => ({
    id: data.id,
    seq: 1,
    type: data.type,
    data: data.data,
    authorId: data.authorId,
    createdAt: new Date("2026-12-03T12:00:00.000Z"),
  }));
  db.shape.update.mockReset().mockImplementation(async ({ where, data }) => ({
    id: where.id,
    seq: 1,
    type: data.type,
    data: data.data,
    authorId: "alice-id",
    createdAt: new Date("2026-12-03T12:00:00.000Z"),
  }));
  db.shape.updateMany.mockReset().mockResolvedValue({ count: 1 });
  db.chat.create.mockReset().mockResolvedValue({
    id: 1,
    createdAt: new Date("2026-12-03T12:00:00.000Z"),
  });
});

afterEach(() => {
  for (const ws of testSockets) ws.terminate();
  testSockets.clear();
  serverClients.clear();
  serverRooms.clear();
  vi.restoreAllMocks();
});

afterAll(async () => {
  for (const ws of testSockets) ws.terminate();
  for (const socket of wss.clients) socket.terminate();
  await new Promise<void>((resolve, reject) => {
    wss.close((error) => (error ? reject(error) : resolve()));
  });
});

describe("handshake and Origin validation", () => {
  it("accepts a valid token and sends no stray non-JSON message", async () => {
    const client = await connectAuthenticated("alice-id");
    expect(client.ws.readyState).toBe(WebSocket.OPEN);
    await expectNoMessage(client);
  });

  it("closes with 4401 when no cookie is provided", async () => {
    const client = await connectRaw(port);
    const [code, reason] = (await once(client.ws, "close")) as [number, Buffer];
    expect(code).toBe(4401);
    expect(reason.toString()).toBe("unauthorized");
    expect(serverClients.size).toBe(0);
  });

  it("closes with 4401 when the token has an invalid signature", async () => {
    const client = await connectRaw(port, {
      cookie: `token=${tokenFor("alice-id", "wrong-secret")}`,
    });
    const [code] = (await once(client.ws, "close")) as [number];
    expect(code).toBe(4401);
  });

  it("closes with 4401 when the token is expired", async () => {
    const client = await connectRaw(port, {
      cookie: `token=${tokenFor("alice-id", JWT_SECRET, -10)}`,
    });
    const [code] = (await once(client.ws, "close")) as [number];
    expect(code).toBe(4401);
  });

  it("rejects connections from a disallowed Origin with HTTP 403", async () => {
    const custom = createWsServer({
      port: 0,
      allowedOrigins: ["http://localhost:3000"],
      nodeEnv: "production",
    });
    if (!custom.wss.address()) await once(custom.wss, "listening");
    const customPort = getPort(custom.wss);

    try {
      const ws = new WebSocket(`ws://127.0.0.1:${customPort}`, {
        headers: {
          origin: "https://evil.example.com",
          cookie: `token=${tokenFor("alice-id")}`,
        },
      });
      const [, response] = (await once(ws, "unexpected-response")) as [
        unknown,
        { statusCode?: number },
      ];
      expect(response.statusCode).toBe(403);
    } finally {
      await new Promise<void>((resolve) => custom.wss.close(() => resolve()));
    }
  });
});

describe("join_room and leave_room", () => {
  it("returns room_not_found for an unknown room", async () => {
    db.room.findUnique.mockResolvedValue(null);
    const client = await connectAuthenticated();

    send(client, { type: "join_room", roomId: "missing-room" });
    expect(await client.nextMessage()).toEqual({
      type: "error",
      code: "room_not_found",
      message: "Room not found",
      roomId: "missing-room",
    });
  });

  it("returns a joined snapshot with shapes and members and dedupes duplicate joins", async () => {
    const existingShapes = [
      {
        id: SHAPE_UUID_1,
        seq: 1,
        type: "RECT",
        data: sampleRect,
        authorId: "alice-id",
        createdAt: new Date("2026-12-03T11:00:00.000Z"),
      },
    ];
    db.shape.findMany.mockResolvedValue(existingShapes);
    const client = await connectAuthenticated("alice-id");

    const joined1 = await joinRoom(client, "general");
    expect(joined1).toEqual({
      type: "joined",
      roomId: "general",
      shapes: [
        {
          id: SHAPE_UUID_1,
          seq: 1,
          type: "RECT",
          data: sampleRect,
          authorId: "alice-id",
          createdAt: "2026-12-03T11:00:00.000Z",
        },
      ],
      members: [{ userId: "alice-id", username: "Alice" }],
    });

    await joinRoom(client, "general");
    expect(serverRooms.get("general")?.size).toBe(1);
  });

  it("enforces max 10 rooms per socket", async () => {
    const client = await connectAuthenticated("alice-id");
    for (let i = 0; i < 10; i++) {
      await joinRoom(client, `room-${i}`);
    }

    send(client, { type: "join_room", roomId: "room-overflow" });
    expect(await client.nextMessage()).toEqual({
      type: "error",
      code: "room_limit",
      message: "Room limit reached",
      roomId: "room-overflow",
    });
  });

  it("requires membership before shape:add, shape:erase, or chat", async () => {
    const client = await connectAuthenticated("alice-id");

    send(client, {
      type: "shape:add",
      roomId: "general",
      shape: { id: SHAPE_UUID_1, data: sampleRect },
    });
    expect(await client.nextMessage()).toMatchObject({
      type: "error",
      code: "not_in_room",
    });

    send(client, {
      type: "shape:erase",
      roomId: "general",
      ids: [SHAPE_UUID_1],
    });
    expect(await client.nextMessage()).toMatchObject({
      type: "error",
      code: "not_in_room",
    });

    send(client, { type: "chat", roomId: "general", message: "hello" });
    expect(await client.nextMessage()).toMatchObject({
      type: "error",
      code: "not_in_room",
    });
  });
});

describe("shape:add and shape:erase", () => {
  it("rejects invalid shape payloads without touching Prisma", async () => {
    const client = await connectAuthenticated("alice-id");
    await joinRoom(client, "general");

    // NaN serializes to null in JSON; oversized freehand and bad id also fail zod.
    send(client, {
      type: "shape:add",
      roomId: "general",
      shape: { id: "not-a-uuid", data: { ...sampleRect, x: Number.NaN } },
    });
    expect(await client.nextMessage()).toMatchObject({
      type: "error",
      code: "invalid_message",
    });

    const tooManyPoints = Array.from({ length: 5001 }, (_, i) => [i, i]);
    send(client, {
      type: "shape:add",
      roomId: "general",
      shape: {
        id: SHAPE_UUID_1,
        data: {
          type: "freehand",
          points: tooManyPoints,
          stroke: "#6366f1",
          strokeWidth: 3,
        },
      },
    });
    expect(await client.nextMessage()).toMatchObject({
      type: "error",
      code: "invalid_message",
    });
    expect(db.shape.create).not.toHaveBeenCalled();
  });

  it("persists a valid shape once and broadcasts only to subscribers of that room", async () => {
    const alice = await connectAuthenticated("alice-id");
    const bob = await connectAuthenticated("bob-id");
    const carol = await connectAuthenticated("carol-id");

    await joinRoom(alice, "general");
    await joinRoom(bob, "general");
    expect(await alice.nextMessage()).toMatchObject({ type: "presence" });
    await joinRoom(carol, "other-room");

    send(alice, {
      type: "shape:add",
      roomId: "general",
      shape: { id: SHAPE_UUID_1, data: sampleRect },
    });

    const aliceMsg = await alice.nextMessage();
    const bobMsg = await bob.nextMessage();
    expect(aliceMsg).toMatchObject({
      type: "shape:added",
      roomId: "general",
      shape: { id: SHAPE_UUID_1, type: "RECT", data: sampleRect },
    });
    expect(bobMsg).toEqual(aliceMsg);
    expect(db.shape.create).toHaveBeenCalledTimes(1);
    await expectNoMessage(carol);
  });

  it("treats a duplicate shape:add id as idempotent", async () => {
    const alice = await connectAuthenticated("alice-id");
    const bob = await connectAuthenticated("bob-id");
    await joinRoom(alice, "general");
    await joinRoom(bob, "general");
    await alice.nextMessage(); // presence

    db.shape.findUnique.mockResolvedValueOnce({
      id: SHAPE_UUID_1,
      seq: 1,
      roomId: TEST_ROOM_ID,
      type: "RECT",
      data: sampleRect,
      authorId: "alice-id",
      erasedAt: null,
      createdAt: new Date("2026-12-03T12:00:00.000Z"),
    });

    send(alice, {
      type: "shape:add",
      roomId: "general",
      shape: { id: SHAPE_UUID_1, data: sampleRect },
    });

    expect(await alice.nextMessage()).toMatchObject({
      type: "shape:added",
      shape: { id: SHAPE_UUID_1 },
    });
    expect(db.shape.create).not.toHaveBeenCalled();
    await expectNoMessage(bob);
  });

  it("erases only existing non-erased ids and excludes other rooms", async () => {
    const alice = await connectAuthenticated("alice-id");
    const bob = await connectAuthenticated("bob-id");
    const carol = await connectAuthenticated("carol-id");

    await joinRoom(alice, "general");
    await joinRoom(bob, "general");
    await alice.nextMessage(); // presence
    await joinRoom(carol, "other-room");

    db.shape.findMany.mockResolvedValueOnce([{ id: SHAPE_UUID_1 }]);

    send(alice, {
      type: "shape:erase",
      roomId: "general",
      ids: [SHAPE_UUID_1, SHAPE_UUID_2],
    });

    const expected = {
      type: "shape:erased",
      roomId: "general",
      ids: [SHAPE_UUID_1],
      byUserId: "alice-id",
    };
    expect(await alice.nextMessage()).toEqual(expected);
    expect(await bob.nextMessage()).toEqual(expected);
    expect(db.shape.updateMany).toHaveBeenCalledTimes(1);
    await expectNoMessage(carol);
  });
});

describe("text chat", () => {
  it("persists and broadcasts text chat to room members", async () => {
    const alice = await connectAuthenticated("alice-id");
    const bob = await connectAuthenticated("bob-id");
    await joinRoom(alice, "general");
    await joinRoom(bob, "general");
    await alice.nextMessage(); // presence

    send(alice, { type: "chat", roomId: "general", message: "hello" });

    const expected = {
      type: "chat",
      roomId: "general",
      message: "hello",
      userId: "alice-id",
      createdAt: "2026-12-03T12:00:00.000Z",
    };
    expect(await alice.nextMessage()).toEqual(expected);
    expect(await bob.nextMessage()).toEqual(expected);
    expect(db.chat.create).toHaveBeenCalledWith({
      data: { message: "hello", userId: "alice-id", roomId: TEST_ROOM_ID },
    });
  });

  it("reports persistence errors without crashing and remains usable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const alice = await connectAuthenticated("alice-id");
    await joinRoom(alice, "general");

    db.chat.create.mockRejectedValueOnce(new Error("database down"));
    send(alice, { type: "chat", roomId: "general", message: "first" });
    expect(await alice.nextMessage()).toMatchObject({
      type: "error",
      code: "internal",
    });

    send(alice, { type: "chat", roomId: "general", message: "second" });
    expect(await alice.nextMessage()).toMatchObject({
      type: "chat",
      message: "second",
    });
  });
});

describe("lifecycle, heartbeat, payload cap, and rate limiting", () => {
  it("removes a disconnected client from clients and rooms and notifies remaining members", async () => {
    const alice = await connectAuthenticated("alice-id");
    const bob = await connectAuthenticated("bob-id");
    await joinRoom(alice, "general");
    await joinRoom(bob, "general");
    await alice.nextMessage(); // bob joined

    expect(serverClients.size).toBe(2);
    expect(serverRooms.get("general")?.size).toBe(2);

    bob.ws.close();
    await once(bob.ws, "close");
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(serverClients.size).toBe(1);
    expect(serverRooms.get("general")?.size).toBe(1);
    expect(await alice.nextMessage()).toEqual({
      type: "presence",
      roomId: "general",
      members: [{ userId: "alice-id", username: "Alice" }],
    });
  });

  it("terminates a client that misses heartbeat pongs", async () => {
    vi.useFakeTimers();
    const custom = createWsServer({
      port: 0,
      heartbeatIntervalMs: 1000,
    });

    try {
      if (!custom.wss.address()) await once(custom.wss, "listening");
      const customPort = getPort(custom.wss);

      // Stub server-side ping so no ping frame reaches the client and no pong returns.
      const pingSpy = vi
        .spyOn(WebSocket.prototype, "ping")
        .mockImplementation(() => {});

      const client = await connectAuthenticated("alice-id", customPort);
      expect(custom.clients.size).toBe(1);

      await vi.advanceTimersByTimeAsync(1000);
      expect(pingSpy).toHaveBeenCalledTimes(1);

      const closePromise = once(client.ws, "close");
      await vi.advanceTimersByTimeAsync(1000);
      await closePromise;
      expect(custom.clients.size).toBe(0);
    } finally {
      vi.useRealTimers();
      await new Promise<void>((resolve) => custom.wss.close(() => resolve()));
    }
  });

  it("closes connections that exceed maxPayload (64 KiB)", async () => {
    const client = await connectAuthenticated("alice-id");
    const closePromise = once(client.ws, "close");
    client.ws.send("x".repeat(65 * 1024));
    const [code] = (await closePromise) as [number];
    expect(code).toBe(1009);
  });

  it("sends rate_limited when a socket exceeds the per-connection token bucket", async () => {
    const client = await connectAuthenticated("alice-id");
    const state = Array.from(serverClients.values())[0];
    expect(state).toBeDefined();
    if (state) {
      state.bucket.tokens = 0;
      state.bucket.lastRefill = Date.now();
    }

    send(client, { type: "join_room", roomId: "general" });
    expect(await client.nextMessage()).toMatchObject({
      type: "error",
      code: "rate_limited",
    });
  });
});
