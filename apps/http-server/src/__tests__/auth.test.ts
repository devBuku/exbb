import { generateToken, verifyToken } from "@repo/auth/jwt";
import { hashPassword, isHashed, verifyPassword } from "@repo/auth/password";
import prisma from "@repo/database/client";
import request from "supertest";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import { createApp } from "../app";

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
};

const db = prisma as unknown as PrismaMock;
const app = createApp();

const tokenFor = (userId = "user-1") => generateToken({ userId }, JWT_SECRET);
const authCookie = (userId = "user-1") => `token=${tokenFor(userId)}`;

function getSetCookieHeader(response: request.Response): string {
  const setCookie = response.headers["set-cookie"];
  return Array.isArray(setCookie) ? String(setCookie[0] ?? "") : "";
}

function tokenFrom(response: request.Response): string {
  return getSetCookieHeader(response).match(/token=([^;]+)/)?.[1] ?? "";
}

beforeEach(() => {
  db.user.findUnique.mockReset().mockResolvedValue(null);
  db.user.create.mockReset().mockResolvedValue({
    id: "user-1",
    email: "test@example.com",
    username: "alice",
  });
  db.user.update.mockReset().mockResolvedValue({});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("health", () => {
  it("returns 200 and a health message", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ message: "I am healthy!" });
  });
});

describe("CORS", () => {
  it("sets access-control-allow-credentials for an allowed origin", async () => {
    const response = await request(app)
      .get("/health")
      .set("Origin", "http://localhost:3000");

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost:3000",
    );
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("omits CORS headers for a disallowed origin", async () => {
    const response = await request(app)
      .get("/health")
      .set("Origin", "https://evil.example.com");

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
    expect(
      response.headers["access-control-allow-credentials"],
    ).toBeUndefined();
  });
});

describe("signup", () => {
  it("hashes the password, sets an httpOnly cookie, and returns the user without password", async () => {
    const response = await request(app).post("/api/auth/signup").send({
      email: "  Test@Example.com  ",
      username: "  alice  ",
      password: "Password1",
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      user: {
        id: "user-1",
        email: "test@example.com",
        username: "alice",
      },
    });
    expect(response.body.user.password).toBeUndefined();

    expect(db.user.findUnique).toHaveBeenCalledWith({
      where: { email: "test@example.com" },
    });

    const createArgs = db.user.create.mock.calls[0]?.[0] as {
      data: { email: string; username: string; password: string };
    };
    expect(createArgs.data.email).toBe("test@example.com");
    expect(createArgs.data.username).toBe("alice");
    expect(createArgs.data.password).not.toBe("Password1");
    expect(isHashed(createArgs.data.password)).toBe(true);
    expect(await verifyPassword("Password1", createArgs.data.password)).toBe(
      true,
    );

    const cookie = getSetCookieHeader(response);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).not.toContain("Secure");

    const decoded = verifyToken(tokenFrom(response), JWT_SECRET);
    expect(decoded).toMatchObject({ userId: "user-1" });
    expect(decoded).toHaveProperty("exp");
  });

  it("rejects an invalid email, short username, or weak password", async () => {
    const response = await request(app).post("/api/auth/signup").send({
      email: "not-an-email",
      username: "a",
      password: "weak",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(Array.isArray(response.body.errors)).toBe(true);
    expect(db.user.findUnique).not.toHaveBeenCalled();
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("returns 409 when the email already exists", async () => {
    db.user.findUnique.mockResolvedValue({ id: "existing" });

    const response = await request(app).post("/api/auth/signup").send({
      email: "test@example.com",
      username: "alice",
      password: "Password1",
    });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("User already exists");
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("maps a Prisma P2002 error to 409", async () => {
    db.user.create.mockRejectedValueOnce({ code: "P2002" });

    const response = await request(app).post("/api/auth/signup").send({
      email: "test@example.com",
      username: "alice",
      password: "Password1",
    });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("User already exists");
  });

  it("turns an unexpected Prisma error into a 500 response", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.user.create.mockRejectedValueOnce(new Error("database down"));

    const response = await request(app).post("/api/auth/signup").send({
      email: "test@example.com",
      username: "alice",
      password: "Password1",
    });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("something went wrong");
  });

  it("reports a malformed JSON body as 400", async () => {
    const response = await request(app)
      .post("/api/auth/signup")
      .set("Content-Type", "application/json")
      .send("{not json");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid JSON body" });
  });
});

describe("signin", () => {
  it("signs in with a hashed password and sets a JWT cookie", async () => {
    const hashed = await hashPassword("Password1");
    db.user.findUnique.mockResolvedValue({
      id: "user-2",
      email: "test@example.com",
      username: "bob",
      password: hashed,
    });

    const response = await request(app).post("/api/auth/signin").send({
      email: "  Test@Example.com ",
      password: "Password1",
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: {
        id: "user-2",
        email: "test@example.com",
        username: "bob",
      },
    });
    expect(db.user.update).not.toHaveBeenCalled();
    expect(verifyToken(tokenFrom(response), JWT_SECRET)).toMatchObject({
      userId: "user-2",
    });
  });

  it("accepts a legacy plaintext user once and rehashes the password in place", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "user-legacy",
      email: "legacy@example.com",
      username: "legacy",
      password: "legacy-weak-password",
    });

    const response = await request(app).post("/api/auth/signin").send({
      email: "legacy@example.com",
      password: "legacy-weak-password",
    });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: "user-legacy",
      email: "legacy@example.com",
      username: "legacy",
    });
    expect(db.user.update).toHaveBeenCalledTimes(1);
    const updateArgs = db.user.update.mock.calls[0]?.[0] as {
      where: { id: string };
      data: { password: string };
    };
    expect(updateArgs.where).toEqual({ id: "user-legacy" });
    expect(isHashed(updateArgs.data.password)).toBe(true);
    expect(
      await verifyPassword("legacy-weak-password", updateArgs.data.password),
    ).toBe(true);
  });

  it("rejects a sign-in with the wrong password", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "user-2",
      email: "test@example.com",
      username: "bob",
      password: await hashPassword("Different1"),
    });

    const response = await request(app).post("/api/auth/signin").send({
      email: "test@example.com",
      password: "Password1",
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
  });

  it("rejects an unknown email with the same generic 401 message", async () => {
    const response = await request(app).post("/api/auth/signin").send({
      email: "missing@example.com",
      password: "Password1",
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
  });

  it("rejects an invalid signin payload", async () => {
    const response = await request(app).post("/api/auth/signin").send({
      email: "not-an-email",
      password: "",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it("rate limits after 10 failed sign-in attempts per minute", async () => {
    const limitedApp = createApp({ enableRateLimit: true });

    for (let i = 0; i < 10; i++) {
      const res = await request(limitedApp).post("/api/auth/signin").send({
        email: "missing@example.com",
        password: "Password1",
      });
      expect(res.status).toBe(401);
    }

    const blocked = await request(limitedApp).post("/api/auth/signin").send({
      email: "missing@example.com",
      password: "Password1",
    });
    expect(blocked.status).toBe(429);
  });
});

describe("me", () => {
  it("returns the current user for a valid cookie", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "test@example.com",
      username: "alice",
    });

    const response = await request(app)
      .get("/api/auth/me")
      .set("Cookie", authCookie("user-1"));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: {
        id: "user-1",
        email: "test@example.com",
        username: "alice",
      },
    });
  });

  it("returns 401 when no cookie is provided", async () => {
    const response = await request(app).get("/api/auth/me");
    expect(response.status).toBe(401);
  });

  it("returns 401 for a tampered token", async () => {
    const response = await request(app)
      .get("/api/auth/me")
      .set("Cookie", "token=tampered.jwt.value");
    expect(response.status).toBe(401);
  });

  it("returns 401 for an expired JWT cookie", async () => {
    const expired = generateToken({ userId: "user-1" }, JWT_SECRET, {
      expiresIn: -10,
    });
    const response = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `token=${expired}`);

    expect(response.status).toBe(401);
  });

  it("returns 401 when the user no longer exists", async () => {
    db.user.findUnique.mockResolvedValue(null);

    const response = await request(app)
      .get("/api/auth/me")
      .set("Cookie", authCookie("deleted-user"));

    expect(response.status).toBe(401);
  });
});

describe("logout", () => {
  it("clears the token cookie with matching flags and subsequent me is 401", async () => {
    const response = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", authCookie());

    expect(response.status).toBe(200);
    const cookie = getSetCookieHeader(response);
    expect(cookie).toContain("token=;");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");

    const meResponse = await request(app).get("/api/auth/me");
    expect(meResponse.status).toBe(401);
  });
});

describe("cookie flags in production", () => {
  it("sets the Secure attribute when NODE_ENV=production", async () => {
    vi.resetModules();
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "a-very-long-production-secret-32-chars";

    try {
      const { createApp: createProdApp } = await import("../app.js");
      const prismaModule = await import("@repo/database/client");
      const prodDb = prismaModule.default as unknown as PrismaMock;
      prodDb.user.findUnique.mockResolvedValue(null);
      prodDb.user.create.mockResolvedValue({
        id: "user-prod",
        email: "prod@example.com",
        username: "produser",
      });

      const prodApp = createProdApp({ enableRateLimit: false });
      const response = await request(prodApp).post("/api/auth/signup").send({
        email: "prod@example.com",
        username: "produser",
        password: "Password1",
      });

      expect(response.status).toBe(201);
      const cookie = getSetCookieHeader(response);
      expect(cookie).toContain("HttpOnly");
      expect(cookie).toContain("SameSite=Lax");
      expect(cookie).toContain("Secure");
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.JWT_SECRET = prevSecret;
      vi.resetModules();
    }
  });
});
