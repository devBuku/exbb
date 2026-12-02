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
  test,
  vi,
  type Mock,
} from "vitest";
import WebSocket from "ws";
import { users, wss } from "../index";

// Prisma is mocked because these tests are about the WebSocket protocol, not
// about a database. The import above still gets the real TypeScript types; at
// runtime Vitest replaces the module with these two spies.
vi.mock("@repo/database/client", () => ({
  __esModule: true,
  default: {
    room: { findUnique: vi.fn() },
    chat: { create: vi.fn() },
  },
}));

const JWT_SECRET = "test-secret";
const TEST_ROOM_ID = 7;

type PrismaMock = {
  room: { findUnique: Mock };
  chat: { create: Mock };
};

const db = prisma as unknown as PrismaMock;
const clients = new Set<WebSocket>();

interface Client {
  ws: WebSocket;
  nextMessage: (timeoutMs?: number) => Promise<string>;
  drain: () => void;
}

let port: number;

function tokenFor(userId: string, secret = JWT_SECRET) {
  return generateToken({ userId }, secret);
}

function getPort() {
  const address = wss.address();
  if (address && typeof address !== "string") return address.port;
  throw new Error("WebSocket server is not listening");
}

// Collects incoming frames so a test can read them one at a time. WS delivery
// is asynchronous, so `nextMessage` waits instead of assuming a message is
// already there.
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
    nextMessage(timeoutMs = 2000) {
      const buffered = queue.shift();
      if (buffered !== undefined) return Promise.resolve(buffered);

      return new Promise<string>((resolve, reject) => {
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
    },
    drain() {
      queue.length = 0;
    },
  };
}

async function connect(cookie?: string): Promise<Client> {
  const ws = new WebSocket(
    `ws://127.0.0.1:${port}`,
    cookie ? { headers: { cookie } } : undefined,
  );
  // Rejected connections close while the handshake is finishing; swallowing
  // the client-side error keeps Vitest from reporting an unhandled error event.
  ws.on("error", () => {});
  clients.add(ws);
  const client = trackClient(ws);
  await once(ws, "open");
  return client;
}

async function connectAuthenticated(userId = "alice-id") {
  const client = await connect(`token=${tokenFor(userId)}`);
  client.drain(); // discard the server's startup "something" message
  return client;
}

function send(client: Client, value: unknown) {
  client.ws.send(JSON.stringify(value));
}

async function readJson(client: Client) {
  return JSON.parse(await client.nextMessage()) as Record<string, unknown>;
}

async function expectNoMessage(client: Client) {
  await expect(client.nextMessage(100)).rejects.toThrow(/Timed out/);
}

// join_room/leave_room have no acknowledgement. Sending malformed JSON from
// the same socket and waiting for its error response gives us a barrier: the
// server handles frames from one socket in order, so once the error arrives,
// the join/leave before it has definitely been processed.
async function waitUntilHandled(client: Client) {
  client.drain();
  client.ws.send("barrier");
  expect(await client.nextMessage()).toBe(
    JSON.stringify({ type: "error", message: "Invalid JSON" }),
  );
}

beforeAll(async () => {
  // PORT=0 is set in test/setup-env.js; the OS picks a free port.
  if (!wss.address()) await once(wss, "listening");
  port = getPort();
});

beforeEach(() => {
  db.room.findUnique.mockReset().mockResolvedValue({ id: TEST_ROOM_ID });
  db.chat.create.mockReset().mockResolvedValue({ id: 1 });
});

afterEach(() => {
  for (const ws of clients) ws.terminate();
  clients.clear();
  users.length = 0;
  vi.restoreAllMocks();
});

afterAll(async () => {
  for (const ws of clients) ws.terminate();
  for (const socket of wss.clients) socket.terminate();
  await new Promise<void>((resolve, reject) => {
    wss.close((error) => (error ? reject(error) : resolve()));
  });
});

describe("authentication", () => {
  test("accepts a client with a valid JWT", async () => {
    const client = await connect(`token=${tokenFor("alice-id")}`);

    expect(await client.nextMessage()).toBe("something");
    expect(client.ws.readyState).toBe(WebSocket.OPEN);
  });

  test("rejects a client without an authentication cookie", async () => {
    const client = await connect();

    await once(client.ws, "close");

    expect(await client.nextMessage()).toBe(
      "Unauthorized: connection closed!!",
    );
    expect(users).toHaveLength(0);
  });

  test("rejects a client with an invalid JWT", async () => {
    // Signed with a different secret: parsing succeeds but verification fails.
    const client = await connect(
      `token=${tokenFor("intruder-id", "wrong-secret")}`,
    );

    await once(client.ws, "close");

    await expectNoMessage(client);
    expect(users).toHaveLength(0);
  });
});

describe("connection management", () => {
  test("adds an authenticated user to the active users collection", async () => {
    await connectAuthenticated("alice-id");

    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ userId: "alice-id", rooms: [] });
  });

  // KNOWN BUG (expected failure): the connection handler never registers a
  // "close" listener, so users[] is not cleaned up on disconnect.
  test.fails(
    "removes a disconnected user from the active users collection",
    async () => {
      const client = await connectAuthenticated("alice-id");
      expect(users).toHaveLength(1);

      client.ws.close();
      await once(client.ws, "close");
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(users).toHaveLength(0);
    },
  );
});

describe("room management", () => {
  test("a user can join a room", async () => {
    const client = await connectAuthenticated();

    send(client, { type: "join_room", roomId: "general" });
    await waitUntilHandled(client);

    expect(users[0]?.rooms).toEqual(["general"]);
  });

  test("a user can leave a room", async () => {
    const client = await connectAuthenticated();

    send(client, { type: "join_room", roomId: "general" });
    await waitUntilHandled(client);
    send(client, { type: "leave_room", roomId: "general" });
    await waitUntilHandled(client);

    expect(users[0]?.rooms).toEqual([]);
  });

  // KNOWN GAP (expected failure): there is no duplicate-subscription check;
  // join_room pushes the slug every time it is received.
  test.fails(
    "joining the same room twice does not create duplicate subscriptions",
    async () => {
      const client = await connectAuthenticated();

      send(client, { type: "join_room", roomId: "general" });
      await waitUntilHandled(client);
      send(client, { type: "join_room", roomId: "general" });
      await waitUntilHandled(client);

      expect(users[0]?.rooms).toEqual(["general"]);
    },
  );

  test("leaving one room does not affect subscriptions to other rooms", async () => {
    const client = await connectAuthenticated();

    send(client, { type: "join_room", roomId: "general" });
    await waitUntilHandled(client);
    send(client, { type: "join_room", roomId: "random" });
    await waitUntilHandled(client);
    send(client, { type: "leave_room", roomId: "general" });
    await waitUntilHandled(client);

    expect(users[0]?.rooms).toEqual(["random"]);
  });
});

describe("message broadcasting", () => {
  test("broadcasts a chat to users subscribed to the room", async () => {
    const alice = await connectAuthenticated("alice-id");
    const bob = await connectAuthenticated("bob-id");

    send(alice, { type: "join_room", roomId: "general" });
    await waitUntilHandled(alice);
    send(bob, { type: "chat", roomId: "general", message: "hello" });

    expect(await readJson(alice)).toEqual({
      type: "chat",
      message: "hello",
      roomId: "general",
    });
  });

  test("does not send room messages to users who never joined", async () => {
    const alice = await connectAuthenticated("alice-id");
    const bob = await connectAuthenticated("bob-id");

    send(alice, { type: "join_room", roomId: "general" });
    await waitUntilHandled(alice);
    send(bob, { type: "chat", roomId: "general", message: "hello" });

    expect(await readJson(alice)).toEqual({
      type: "chat",
      message: "hello",
      roomId: "general",
    });
    await expectNoMessage(bob);
  });

  test("does not send room messages to users subscribed to another room", async () => {
    const alice = await connectAuthenticated("alice-id");
    const bob = await connectAuthenticated("bob-id");
    const carol = await connectAuthenticated("carol-id");

    send(alice, { type: "join_room", roomId: "general" });
    await waitUntilHandled(alice);
    send(bob, { type: "join_room", roomId: "random" });
    await waitUntilHandled(bob);
    send(carol, { type: "chat", roomId: "general", message: "hello" });

    expect(await readJson(alice)).toEqual({
      type: "chat",
      message: "hello",
      roomId: "general",
    });
    await expectNoMessage(bob);
    await expectNoMessage(carol);
  });
});

describe("message validation", () => {
  test("reports invalid JSON", async () => {
    const client = await connectAuthenticated();

    client.ws.send("{not json");

    expect(await readJson(client)).toEqual({
      type: "error",
      message: "Invalid JSON",
    });
    expect(db.room.findUnique).not.toHaveBeenCalled();
  });

  test("ignores unknown message types without side effects", async () => {
    const client = await connectAuthenticated();

    send(client, { type: "unknown", roomId: "general", message: "hi" });

    await expectNoMessage(client);
    expect(db.room.findUnique).not.toHaveBeenCalled();
    expect(db.chat.create).not.toHaveBeenCalled();
  });

  test("rejects a chat with a non-string room id", async () => {
    const client = await connectAuthenticated();

    send(client, { type: "chat", roomId: 7, message: "hi" });

    expect(await readJson(client)).toEqual({
      type: "error",
      message: "Invalid Room",
    });
    expect(db.room.findUnique).not.toHaveBeenCalled();
    expect(db.chat.create).not.toHaveBeenCalled();
  });

  test("rejects a chat for a room that does not exist", async () => {
    db.room.findUnique.mockResolvedValue(null);
    const client = await connectAuthenticated();

    send(client, { type: "chat", roomId: "missing", message: "hi" });

    expect(await readJson(client)).toEqual({
      type: "error",
      message: "Invalid Room",
    });
    expect(db.room.findUnique).toHaveBeenCalledWith({
      where: { slug: "missing" },
    });
    expect(db.chat.create).not.toHaveBeenCalled();
  });

  test("rejects a chat with a non-string message", async () => {
    const client = await connectAuthenticated();

    send(client, { type: "chat", roomId: "general", message: 42 });

    expect(await readJson(client)).toEqual({
      type: "error",
      message: "Invalid message",
    });
    expect(db.room.findUnique).toHaveBeenCalledWith({
      where: { slug: "general" },
    });
    expect(db.chat.create).not.toHaveBeenCalled();
  });
});

describe("database interactions", () => {
  test("looks up the room by slug before broadcasting", async () => {
    const client = await connectAuthenticated();
    send(client, { type: "join_room", roomId: "general" });
    await waitUntilHandled(client);

    send(client, { type: "chat", roomId: "general", message: "hi" });

    expect(await readJson(client)).toEqual({
      type: "chat",
      message: "hi",
      roomId: "general",
    });
    expect(db.room.findUnique).toHaveBeenCalledWith({
      where: { slug: "general" },
    });
  });

  test("persists the chat with the authenticated user and resolved room id", async () => {
    const client = await connectAuthenticated("bob-id");
    send(client, { type: "join_room", roomId: "general" });
    await waitUntilHandled(client);

    send(client, { type: "chat", roomId: "general", message: "persist me" });

    expect(await readJson(client)).toEqual({
      type: "chat",
      message: "persist me",
      roomId: "general",
    });
    expect(db.chat.create).toHaveBeenCalledWith({
      data: { message: "persist me", userId: "bob-id", roomId: TEST_ROOM_ID },
    });
  });

  test("reports a room lookup error and remains usable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const client = await connectAuthenticated();
    send(client, { type: "join_room", roomId: "general" });
    await waitUntilHandled(client);

    db.room.findUnique.mockRejectedValueOnce(new Error("database down"));
    send(client, { type: "chat", roomId: "general", message: "first" });
    expect(await readJson(client)).toEqual({
      type: "error",
      message: "Internal server error",
    });
    expect(db.chat.create).not.toHaveBeenCalled();

    send(client, { type: "chat", roomId: "general", message: "second" });
    expect(await readJson(client)).toEqual({
      type: "chat",
      message: "second",
      roomId: "general",
    });
  });

  test("reports a persistence error and remains usable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const client = await connectAuthenticated();
    send(client, { type: "join_room", roomId: "general" });
    await waitUntilHandled(client);

    db.chat.create.mockRejectedValueOnce(new Error("database down"));
    send(client, { type: "chat", roomId: "general", message: "first" });
    expect(await readJson(client)).toEqual({
      type: "error",
      message: "Internal server error",
    });

    send(client, { type: "chat", roomId: "general", message: "second" });
    expect(await readJson(client)).toEqual({
      type: "chat",
      message: "second",
      roomId: "general",
    });
  });
});
