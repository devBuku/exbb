import { generateToken } from "@repo/auth/jwt";
import prisma from "@repo/database/client";
import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
  type Mock,
} from "vitest";
import { app, server } from "../index";

// These tests exercise the real Express routes and middleware. Only Prisma is
// replaced: we care about status codes, cookies, validation and query arguments,
// not about a live database.
vi.mock("@repo/database/client", () => ({
  __esModule: true,
  default: {
    user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    room: { findUnique: vi.fn(), create: vi.fn() },
    chat: { findMany: vi.fn() },
  },
}));

const JWT_SECRET = "test-secret";

type PrismaMock = {
  user: { findUnique: Mock; create: Mock; update: Mock };
  room: { findUnique: Mock; create: Mock };
  chat: { findMany: Mock };
};

const db = prisma as unknown as PrismaMock;

const tokenFor = (userId = "user-1") => generateToken({ userId }, JWT_SECRET);
const authCookie = (userId = "user-1") => `token=${tokenFor(userId)}`;

beforeEach(() => {
  db.user.findUnique.mockReset().mockResolvedValue(null);
  db.user.create.mockReset().mockResolvedValue({
    id: "user-1",
    email: "test@example.com",
    username: "alice",
    password: "Password1",
  });
  db.user.update.mockReset().mockResolvedValue({});
  db.room.findUnique.mockReset().mockResolvedValue(null);
  db.room.create.mockReset().mockResolvedValue({ id: 1, slug: "general" });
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
  test("rejects a protected route with no cookie", async () => {
    const response = await request(app).get("/api/chat/general");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Unauthorized!");
  });

  test("rejects a protected route with an invalid token", async () => {
    const response = await request(app)
      .get("/api/chat/general")
      .set("Cookie", "token=not-a-jwt");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
  });
});

describe("room creation", () => {
  test("creates a room with the authenticated user as admin", async () => {
    const response = await request(app)
      .post("/api/room/create")
      .set("Cookie", authCookie("admin-1"))
      .send({ slug: "general" });

    expect(response.status).toBe(201);
    expect(db.room.findUnique).toHaveBeenCalledWith({
      where: { slug: "general" },
    });
    expect(db.room.create).toHaveBeenCalledWith({
      data: { slug: "general", adminId: "admin-1" },
    });
  });

  test("rejects an invalid slug before touching Prisma", async () => {
    const response = await request(app)
      .post("/api/room/create")
      .set("Cookie", authCookie())
      .send({ slug: "ab" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(db.room.findUnique).not.toHaveBeenCalled();
    expect(db.room.create).not.toHaveBeenCalled();
  });

  test("requires authentication", async () => {
    const response = await request(app)
      .post("/api/room/create")
      .send({ slug: "general" });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Unauthorized!");
    expect(db.room.create).not.toHaveBeenCalled();
  });

  test("returns 409 when the slug is already taken", async () => {
    db.room.findUnique.mockResolvedValue({ id: 1, slug: "general" });

    const response = await request(app)
      .post("/api/room/create")
      .set("Cookie", authCookie())
      .send({ slug: "general" });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Room slug already taken");
    expect(db.room.create).not.toHaveBeenCalled();
  });

  test("maps a Prisma P2002 error to 409", async () => {
    db.room.create.mockRejectedValueOnce({ code: "P2002" });

    const response = await request(app)
      .post("/api/room/create")
      .set("Cookie", authCookie())
      .send({ slug: "general" });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Room slug already taken");
  });
});

describe("chat history", () => {
  test("returns chats for an existing room", async () => {
    const chats = [{ id: 1, message: "hi", userId: "user-1", roomId: 7 }];
    db.room.findUnique.mockResolvedValue({ id: 7, slug: "general" });
    db.chat.findMany.mockResolvedValue(chats);

    const response = await request(app)
      .get("/api/chat/general")
      .set("Cookie", authCookie());

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ chats });
    expect(db.room.findUnique).toHaveBeenCalledWith({
      where: { slug: "general" },
    });
    expect(db.chat.findMany).toHaveBeenCalledWith({
      where: { roomId: 7 },
      orderBy: { id: "desc" },
      take: 50,
    });
  });

  test("returns 404 for an unknown room without querying chats", async () => {
    const response = await request(app)
      .get("/api/chat/missing")
      .set("Cookie", authCookie());

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Room not found");
    expect(db.chat.findMany).not.toHaveBeenCalled();
  });

  test("turns a Prisma error into a 500 response", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.room.findUnique.mockRejectedValueOnce(new Error("database down"));

    const response = await request(app)
      .get("/api/chat/general")
      .set("Cookie", authCookie());

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("something went wrong");
  });
});
