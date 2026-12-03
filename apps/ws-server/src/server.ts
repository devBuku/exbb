import { verifyToken } from "@repo/auth/jwt";
import prisma from "@repo/database/client";
import {
  toPrismaShapeType,
  type ShapeData,
  type ShapeRecord,
} from "@repo/validation/shape";
import {
  clientMessageSchema,
  type ClientMessage,
  type RoomMemberInfo,
  type ServerMessage,
} from "@repo/validation/ws";
import * as cookie from "cookie";
import type { IncomingMessage } from "node:http";
import WebSocket, { WebSocketServer, type VerifyClientCallbackAsync } from "ws";
import { FRONTEND_URL, JWT_SECRET, NODE_ENV } from "./config/env";

const MAX_PAYLOAD_BYTES = 64 * 1024;
const MAX_ROOMS_PER_SOCKET = 10;
const DEFAULT_HEARTBEAT_MS = 30_000;
const BUCKET_CAPACITY = 120;
const BUCKET_REFILL_PER_SEC = 60;
const MAX_RATE_VIOLATIONS = 5;

export interface RateBucket {
  tokens: number;
  lastRefill: number;
}

export interface ClientState {
  userId: string;
  username: string | null;
  rooms: Set<string>;
  alive: boolean;
  bucket: RateBucket;
  rateViolations: number;
  queue: Promise<void>;
}

export interface WsServerHandle {
  wss: WebSocketServer;
  clients: Map<WebSocket, ClientState>;
  rooms: Map<string, Set<WebSocket>>;
}

function sendJson(ws: WebSocket, message: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

function consumeRateToken(bucket: RateBucket, now = Date.now()): boolean {
  const elapsedSec = Math.max(0, (now - bucket.lastRefill) / 1000);
  bucket.tokens = Math.min(
    BUCKET_CAPACITY,
    bucket.tokens + elapsedSec * BUCKET_REFILL_PER_SEC,
  );
  bucket.lastRefill = now;

  if (bucket.tokens < 1) {
    return false;
  }
  bucket.tokens -= 1;
  return true;
}

function toShapeRecord(row: {
  id: string;
  seq: number;
  type: "RECT" | "ELLIPSE" | "LINE" | "ARROW" | "FREEHAND";
  data: unknown;
  authorId: string;
  createdAt?: Date | string;
}): ShapeRecord {
  const createdAt =
    row.createdAt instanceof Date
      ? row.createdAt.toISOString()
      : typeof row.createdAt === "string"
        ? row.createdAt
        : new Date().toISOString();

  return {
    id: row.id,
    seq: row.seq,
    type: row.type,
    data: row.data as ShapeData,
    authorId: row.authorId,
    createdAt,
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

/**
 * Create and wire the authenticated collaborative WebSocket server.
 */
export function createWsServer(options?: {
  port?: number;
  heartbeatIntervalMs?: number;
  allowedOrigins?: string[];
  nodeEnv?: string;
}): WsServerHandle {
  const port = options?.port ?? 3002;
  const heartbeatIntervalMs =
    options?.heartbeatIntervalMs ?? DEFAULT_HEARTBEAT_MS;
  const allowedOrigins = (
    options?.allowedOrigins ??
    FRONTEND_URL.split(",").map((origin) => origin.trim())
  ).filter(Boolean);
  const env = options?.nodeEnv ?? NODE_ENV;

  const clients = new Map<WebSocket, ClientState>();
  const rooms = new Map<string, Set<WebSocket>>();

  const verifyClient: VerifyClientCallbackAsync = (info, callback) => {
    const origin = info.origin || info.req.headers.origin;
    if (!origin) {
      callback(env === "test", 403, "Forbidden");
      return;
    }
    callback(allowedOrigins.includes(origin), 403, "Forbidden");
  };

  const wss = new WebSocketServer({
    port,
    maxPayload: MAX_PAYLOAD_BYTES,
    verifyClient,
  });

  function getRoomMembers(roomSlug: string): RoomMemberInfo[] {
    const roomSockets = rooms.get(roomSlug);
    if (!roomSockets) return [];

    const byUser = new Map<string, RoomMemberInfo>();
    for (const sock of roomSockets) {
      const state = clients.get(sock);
      if (state && !byUser.has(state.userId)) {
        byUser.set(state.userId, {
          userId: state.userId,
          username: state.username ?? "Member",
        });
      }
    }
    return Array.from(byUser.values());
  }

  function broadcastToRoom(
    roomSlug: string,
    message: ServerMessage,
    exclude?: WebSocket,
  ): void {
    const roomSockets = rooms.get(roomSlug);
    if (!roomSockets) return;
    const payload = JSON.stringify(message);
    for (const sock of roomSockets) {
      if (sock !== exclude && sock.readyState === WebSocket.OPEN) {
        sock.send(payload);
      }
    }
  }

  function removeSocketFromRoom(ws: WebSocket, roomSlug: string): void {
    const state = clients.get(ws);
    state?.rooms.delete(roomSlug);

    const roomSockets = rooms.get(roomSlug);
    if (!roomSockets) return;
    roomSockets.delete(ws);

    if (roomSockets.size === 0) {
      rooms.delete(roomSlug);
      return;
    }

    broadcastToRoom(roomSlug, {
      type: "presence",
      roomId: roomSlug,
      members: getRoomMembers(roomSlug),
    });
  }

  async function resolveUsername(state: ClientState): Promise<string> {
    if (state.username) return state.username;
    try {
      const user = await prisma.user.findUnique({
        where: { id: state.userId },
        select: { username: true },
      });
      state.username = user?.username ?? "Member";
    } catch {
      state.username = "Member";
    }
    return state.username;
  }

  async function handleJoinRoom(
    ws: WebSocket,
    state: ClientState,
    roomSlug: string,
  ): Promise<void> {
    const alreadyInRoom = state.rooms.has(roomSlug);
    if (!alreadyInRoom && state.rooms.size >= MAX_ROOMS_PER_SOCKET) {
      sendJson(ws, {
        type: "error",
        code: "room_limit",
        message: "Room limit reached",
        roomId: roomSlug,
      });
      return;
    }

    const room = await prisma.room.findUnique({ where: { slug: roomSlug } });
    if (!room) {
      sendJson(ws, {
        type: "error",
        code: "room_not_found",
        message: "Room not found",
        roomId: roomSlug,
      });
      return;
    }

    await prisma.roomMember.upsert({
      where: {
        roomId_userId: {
          roomId: room.id,
          userId: state.userId,
        },
      },
      create: {
        roomId: room.id,
        userId: state.userId,
        role: "MEMBER",
      },
      update: {},
    });

    await resolveUsername(state);

    const shapesRows = await prisma.shape.findMany({
      where: { roomId: room.id, erasedAt: null },
      orderBy: [{ seq: "asc" }, { createdAt: "asc" }],
      take: 5000,
      select: {
        id: true,
        seq: true,
        type: true,
        data: true,
        authorId: true,
        createdAt: true,
      },
    });

    state.rooms.add(roomSlug);
    let roomSockets = rooms.get(roomSlug);
    if (!roomSockets) {
      roomSockets = new Set();
      rooms.set(roomSlug, roomSockets);
    }
    roomSockets.add(ws);

    const members = getRoomMembers(roomSlug);
    sendJson(ws, {
      type: "joined",
      roomId: roomSlug,
      shapes: shapesRows.map(toShapeRecord),
      members,
    });

    if (!alreadyInRoom) {
      broadcastToRoom(
        roomSlug,
        { type: "presence", roomId: roomSlug, members },
        ws,
      );
    }
  }

  async function handleShapeAdd(
    ws: WebSocket,
    state: ClientState,
    msg: Extract<ClientMessage, { type: "shape:add" }>,
  ): Promise<void> {
    const room = await prisma.room.findUnique({ where: { slug: msg.roomId } });
    if (!room) {
      sendJson(ws, {
        type: "error",
        code: "room_not_found",
        message: "Room not found",
        roomId: msg.roomId,
      });
      return;
    }

    const existing = await prisma.shape.findUnique({
      where: { id: msg.shape.id },
    });

    if (existing) {
      if (existing.roomId !== room.id) {
        sendJson(ws, {
          type: "error",
          code: "invalid_message",
          message: "Shape ID already exists in another room",
          roomId: msg.roomId,
        });
        return;
      }

      if (existing.erasedAt === null) {
        sendJson(ws, {
          type: "shape:added",
          roomId: msg.roomId,
          shape: toShapeRecord(existing),
        });
        return;
      }

      if (existing.roomId === room.id) {
        const revived = await prisma.shape.update({
          where: { id: existing.id },
          data: {
            erasedAt: null,
            erasedById: null,
            type: toPrismaShapeType(msg.shape.data.type),
            data: msg.shape.data,
          },
        });
        broadcastToRoom(msg.roomId, {
          type: "shape:added",
          roomId: msg.roomId,
          shape: toShapeRecord(revived),
        });
      }
      return;
    }

    try {
      const created = await prisma.shape.create({
        data: {
          id: msg.shape.id,
          roomId: room.id,
          authorId: state.userId,
          type: toPrismaShapeType(msg.shape.data.type),
          data: msg.shape.data,
        },
      });
      broadcastToRoom(msg.roomId, {
        type: "shape:added",
        roomId: msg.roomId,
        shape: toShapeRecord(created),
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const raced = await prisma.shape.findUnique({
          where: { id: msg.shape.id },
        });
        if (raced && raced.erasedAt === null) {
          sendJson(ws, {
            type: "shape:added",
            roomId: msg.roomId,
            shape: toShapeRecord(raced),
          });
          return;
        }
      }
      throw error;
    }
  }

  async function handleShapeErase(
    ws: WebSocket,
    state: ClientState,
    msg: Extract<ClientMessage, { type: "shape:erase" }>,
  ): Promise<void> {
    const room = await prisma.room.findUnique({ where: { slug: msg.roomId } });
    if (!room) {
      sendJson(ws, {
        type: "error",
        code: "room_not_found",
        message: "Room not found",
        roomId: msg.roomId,
      });
      return;
    }

    const targets = await prisma.shape.findMany({
      where: {
        id: { in: msg.ids },
        roomId: room.id,
        erasedAt: null,
      },
      select: { id: true },
    });

    const targetIds = targets.map((item) => item.id);
    if (targetIds.length === 0) return;

    await prisma.shape.updateMany({
      where: {
        id: { in: targetIds },
        roomId: room.id,
        erasedAt: null,
      },
      data: {
        erasedAt: new Date(),
        erasedById: state.userId,
      },
    });

    broadcastToRoom(msg.roomId, {
      type: "shape:erased",
      roomId: msg.roomId,
      ids: targetIds,
      byUserId: state.userId,
    });
  }

  async function handleChat(
    ws: WebSocket,
    state: ClientState,
    msg: Extract<ClientMessage, { type: "chat" }>,
  ): Promise<void> {
    const room = await prisma.room.findUnique({ where: { slug: msg.roomId } });
    if (!room) {
      sendJson(ws, {
        type: "error",
        code: "room_not_found",
        message: "Room not found",
        roomId: msg.roomId,
      });
      return;
    }

    const created = await prisma.chat.create({
      data: {
        message: msg.message,
        userId: state.userId,
        roomId: room.id,
      },
    });

    const createdAt =
      created.createdAt instanceof Date
        ? created.createdAt.toISOString()
        : new Date().toISOString();

    broadcastToRoom(msg.roomId, {
      type: "chat",
      roomId: msg.roomId,
      message: msg.message,
      userId: state.userId,
      createdAt,
    });
  }

  async function processMessage(
    ws: WebSocket,
    state: ClientState,
    raw: WebSocket.RawData,
  ): Promise<void> {
    let parsedJson: unknown;
    try {
      const text = typeof raw === "string" ? raw : raw.toString();
      parsedJson = JSON.parse(text);
    } catch {
      sendJson(ws, {
        type: "error",
        code: "invalid_json",
        message: "Invalid JSON",
      });
      return;
    }

    const parsed = clientMessageSchema.safeParse(parsedJson);
    if (!parsed.success) {
      sendJson(ws, {
        type: "error",
        code: "invalid_message",
        message: "Invalid message",
      });
      return;
    }

    const msg = parsed.data;

    try {
      if (msg.type === "join_room") {
        await handleJoinRoom(ws, state, msg.roomId);
        return;
      }

      if (msg.type === "leave_room") {
        removeSocketFromRoom(ws, msg.roomId);
        return;
      }

      if (!state.rooms.has(msg.roomId)) {
        sendJson(ws, {
          type: "error",
          code: "not_in_room",
          message: "Not in room",
          roomId: msg.roomId,
        });
        return;
      }

      if (msg.type === "shape:add") {
        await handleShapeAdd(ws, state, msg);
        return;
      }

      if (msg.type === "shape:erase") {
        await handleShapeErase(ws, state, msg);
        return;
      }

      if (msg.type === "chat") {
        await handleChat(ws, state, msg);
      }
    } catch (error) {
      console.error("WebSocket message handler error", error);
      sendJson(ws, {
        type: "error",
        code: "internal",
        message: "Internal server error",
        roomId: msg.roomId,
      });
    }
  }

  wss.on("connection", (ws: WebSocket, request: IncomingMessage) => {
    const cookies = cookie.parseCookie(request.headers.cookie || "");
    const token = cookies.token;
    const payload = token ? verifyToken(token, JWT_SECRET) : null;

    if (!payload?.userId) {
      ws.close(4401, "unauthorized");
      return;
    }

    const state: ClientState = {
      userId: payload.userId,
      username: null,
      rooms: new Set(),
      alive: true,
      bucket: { tokens: BUCKET_CAPACITY, lastRefill: Date.now() },
      rateViolations: 0,
      queue: Promise.resolve(),
    };
    clients.set(ws, state);

    ws.on("pong", () => {
      state.alive = true;
    });

    ws.on("error", (error) => {
      console.error("WebSocket client error", error);
      ws.terminate();
    });

    ws.on("close", () => {
      const joinedRooms = Array.from(state.rooms);
      for (const roomSlug of joinedRooms) {
        removeSocketFromRoom(ws, roomSlug);
      }
      clients.delete(ws);
    });

    ws.on("message", (data) => {
      if (!consumeRateToken(state.bucket)) {
        state.rateViolations += 1;
        sendJson(ws, {
          type: "error",
          code: "rate_limited",
          message: "Rate limit exceeded",
        });
        if (state.rateViolations >= MAX_RATE_VIOLATIONS) {
          ws.close(4429, "rate_limited");
        }
        return;
      }

      state.queue = state.queue.then(() => processMessage(ws, state, data));
    });
  });

  const heartbeatTimer = setInterval(() => {
    for (const [ws, state] of clients) {
      if (!state.alive) {
        ws.terminate();
        continue;
      }
      state.alive = false;
      ws.ping();
    }
  }, heartbeatIntervalMs);
  heartbeatTimer.unref();

  wss.on("close", () => {
    clearInterval(heartbeatTimer);
    clients.clear();
    rooms.clear();
  });

  return { wss, clients, rooms };
}
