import { generateToken } from "@repo/auth/jwt";
import prisma from "@repo/database/client";
import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import { app, server } from "../index";

vi.mock("@repo/database/client", () => {
  const room = { findUnique: vi.fn(), create: vi.fn() };
  const roomMember = {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  };
  const shape = { findMany: vi.fn() };
  const chat = { findMany: vi.fn() };
  const $transaction = vi.fn(
    async (
      cb: (tx: { room: typeof room; roomMember: typeof roomMember }) => unknown,
    ) => cb({ room, roomMember }),
  );
  return {
    __esModule: true,
    default: {
      user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
      room,
      roomMember,
      shape,
      chat,
      $transaction,
    },
  };
});

const JWT_SECRET = "test-secret";

type PrismaMock = {
  room: { findUnique: Mock; create: Mock };
  roomMember: {
    findUnique: Mock;
    findMany: Mock;
    create: Mock;
    upsert: Mock;
    delete: Mock;
    count: Mock;
  };
  shape: { findMany: Mock };
  chat: { findMany: Mock };
  $transaction: Mock;
};

const db = prisma as unknown as PrismaMock;

const tokenFor = (userId = "user-1") => generateToken({ userId }, JWT_SECRET);
const authCookie = (userId = "user-1") => `token=${tokenFor(userId)}`;

beforeEach(() => {
  db.room.findUnique.mockReset().mockResolvedValue(null);
  db.room.create.mockReset().mockResolvedValue({
    id: 1,
    slug: "general",
    name: null,
    adminId: "user-1",
  });
  db.roomMember.findUnique.mockReset().mockResolvedValue(null);
  db.roomMember.findMany.mockReset().mockResolvedValue([]);
  db.roomMember.create.mockReset().mockResolvedValue({});
  db.roomMember.upsert.mockReset().mockResolvedValue({});
  db.roomMember.delete.mockReset().mockResolvedValue({});
  db.roomMember.count.mockReset().mockResolvedValue(1);
  db.shape.findMany.mockReset().mockResolvedValue([]);
  db.chat.findMany.mockReset().mockResolvedValue([]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

describe("authentication guard", () => {
  it.each([
    ["get", "/api/auth/me"],
    ["get", "/api/room"],
    ["post", "/api/room/create"],
    ["get", "/api/room/general"],
    ["post", "/api/room/general/join"],
    ["post", "/api/room/general/leave"],
    ["get", "/api/room/general/shapes"],
    ["get", "/api/chat/general"],
  ] as const)(
    "returns 401 without a cookie for %s %s",
    async (method, path) => {
      const response = await request(app)[method](path);
      expect(response.status).toBe(401);
    },
  );

  it("rejects a protected route with an invalid token", async () => {
    const response = await request(app)
      .get("/api/chat/general")
      .set("Cookie", "token=not-a-jwt");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
  });
});

describe("room creation", () => {
  it("creates a room and an OWNER membership in a transaction", async () => {
    const response = await request(app)
      .post("/api/room/create")
      .set("Cookie", authCookie("admin-1"))
      .send({ slug: "general", name: "General Board" });

    expect(response.status).toBe(201);
    expect(response.body.room).toMatchObject({ id: 1, slug: "general" });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.room.create).toHaveBeenCalledWith({
      data: { slug: "general", name: "General Board", adminId: "admin-1" },
    });
    expect(db.roomMember.create).toHaveBeenCalledWith({
      data: { roomId: 1, userId: "admin-1", role: "OWNER" },
    });
  });

  it("rejects an invalid slug before touching Prisma", async () => {
    const response = await request(app)
      .post("/api/room/create")
      .set("Cookie", authCookie())
      .send({ slug: "BAD_SLUG!" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(db.room.findUnique).not.toHaveBeenCalled();
    expect(db.room.create).not.toHaveBeenCalled();
  });

  it("returns 409 when the slug is already taken", async () => {
    db.room.findUnique.mockResolvedValue({ id: 1, slug: "general" });

    const response = await request(app)
      .post("/api/room/create")
      .set("Cookie", authCookie())
      .send({ slug: "general" });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Room slug already taken");
    expect(db.room.create).not.toHaveBeenCalled();
  });

  it("maps a Prisma P2002 error to 409", async () => {
    db.room.create.mockRejectedValueOnce({ code: "P2002" });

    const response = await request(app)
      .post("/api/room/create")
      .set("Cookie", authCookie())
      .send({ slug: "general" });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Room slug already taken");
  });
});

describe("room lookup, listing, join and leave", () => {
  it("lists only rooms the caller is a member of", async () => {
    db.roomMember.findMany.mockResolvedValue([
      {
        role: "OWNER",
        room: {
          id: 2,
          slug: "design-sync",
          name: "Design Sync",
          updatedAt: "2026-12-03T10:00:00.000Z",
          _count: { members: 3, shapes: 12 },
        },
      },
    ]);

    const response = await request(app)
      .get("/api/room")
      .set("Cookie", authCookie("user-9"));

    expect(response.status).toBe(200);
    expect(db.roomMember.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-9" },
        orderBy: { room: { updatedAt: "desc" } },
      }),
    );
    expect(response.body).toEqual({
      rooms: [
        {
          id: 2,
          slug: "design-sync",
          name: "Design Sync",
          role: "OWNER",
          memberCount: 3,
          shapeCount: 12,
          updatedAt: "2026-12-03T10:00:00.000Z",
        },
      ],
    });
  });

  it("returns 404 for a missing room on GET /api/room/:slug", async () => {
    const response = await request(app)
      .get("/api/room/missing-room")
      .set("Cookie", authCookie());

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Room not found");
  });

  it("returns 200 with room details when the room exists", async () => {
    db.room.findUnique.mockResolvedValue({
      id: 7,
      slug: "general",
      name: "General",
      _count: { members: 2, shapes: 4 },
    });

    const response = await request(app)
      .get("/api/room/general")
      .set("Cookie", authCookie());

    expect(response.status).toBe(200);
    expect(response.body.room).toMatchObject({ id: 7, slug: "general" });
  });

  it("joins a room idempotently and returns 404 for unknown slug", async () => {
    const missing = await request(app)
      .post("/api/room/unknown-room/join")
      .set("Cookie", authCookie());
    expect(missing.status).toBe(404);

    db.room.findUnique.mockResolvedValue({ id: 7, slug: "general" });
    const joined = await request(app)
      .post("/api/room/general/join")
      .set("Cookie", authCookie("user-2"));

    expect(joined.status).toBe(200);
    expect(db.roomMember.upsert).toHaveBeenCalledWith({
      where: { roomId_userId: { roomId: 7, userId: "user-2" } },
      create: { roomId: 7, userId: "user-2", role: "MEMBER" },
      update: {},
    });
  });

  it("prevents an owner from leaving while other members remain", async () => {
    db.room.findUnique.mockResolvedValue({ id: 7, slug: "general" });
    db.roomMember.findUnique.mockResolvedValue({ role: "OWNER" });
    db.roomMember.count.mockResolvedValue(2);

    const response = await request(app)
      .post("/api/room/general/leave")
      .set("Cookie", authCookie("owner-1"));

    expect(response.status).toBe(409);
    expect(db.roomMember.delete).not.toHaveBeenCalled();
  });
});

describe("shapes and chat endpoints", () => {
  it("returns 403 for non-members on GET /api/room/:slug/shapes", async () => {
    db.room.findUnique.mockResolvedValue({ id: 7, slug: "general" });
    db.roomMember.findUnique.mockResolvedValue(null);

    const response = await request(app)
      .get("/api/room/general/shapes")
      .set("Cookie", authCookie());

    expect(response.status).toBe(403);
    expect(db.shape.findMany).not.toHaveBeenCalled();
  });

  it("returns non-erased shapes in ascending seq order for members", async () => {
    const shapes = [
      { id: "s1", seq: 1, type: "RECT", data: {}, authorId: "u1" },
      { id: "s2", seq: 2, type: "RECT", data: {}, authorId: "u1" },
    ];
    db.room.findUnique.mockResolvedValue({ id: 7, slug: "general" });
    db.roomMember.findUnique.mockResolvedValue({ role: "MEMBER" });
    db.shape.findMany.mockResolvedValue(shapes);

    const response = await request(app)
      .get("/api/room/general/shapes")
      .set("Cookie", authCookie());

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ shapes });
    expect(db.shape.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { roomId: 7, erasedAt: null },
        orderBy: [{ seq: "asc" }, { createdAt: "asc" }],
      }),
    );
  });

  it("returns 403 for non-members on GET /api/chat/:roomSlug", async () => {
    db.room.findUnique.mockResolvedValue({ id: 7, slug: "general" });
    db.roomMember.findUnique.mockResolvedValue(null);

    const response = await request(app)
      .get("/api/chat/general")
      .set("Cookie", authCookie());

    expect(response.status).toBe(403);
    expect(db.chat.findMany).not.toHaveBeenCalled();
  });

  it("returns chats in ascending order with optional before and limit pagination", async () => {
    const chats = [{ id: 1, message: "hi", userId: "user-1", roomId: 7 }];
    db.room.findUnique.mockResolvedValue({ id: 7, slug: "general" });
    db.roomMember.findUnique.mockResolvedValue({ role: "MEMBER" });
    db.chat.findMany.mockResolvedValue(chats);

    const response = await request(app)
      .get("/api/chat/general?before=20&limit=10")
      .set("Cookie", authCookie());

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ chats });
    expect(db.chat.findMany).toHaveBeenCalledWith({
      where: { roomId: 7, id: { lt: 20 } },
      orderBy: { id: "asc" },
      take: 10,
    });
  });

  it("returns 404 for an unknown room without querying chats", async () => {
    const response = await request(app)
      .get("/api/chat/missing")
      .set("Cookie", authCookie());

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Room not found");
    expect(db.chat.findMany).not.toHaveBeenCalled();
  });

  it("turns a Prisma error into a 500 response", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.room.findUnique.mockRejectedValueOnce(new Error("database down"));

    const response = await request(app)
      .get("/api/chat/general")
      .set("Cookie", authCookie());

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("something went wrong");
  });
});
