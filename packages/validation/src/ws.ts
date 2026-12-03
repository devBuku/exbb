import { z } from "zod";
import { slugParamSchema } from "./room";
import { shapeDataSchema, type ShapeRecord } from "./shape";

export const joinRoomMessageSchema = z.object({
  type: z.literal("join_room"),
  roomId: slugParamSchema,
});

export const leaveRoomMessageSchema = z.object({
  type: z.literal("leave_room"),
  roomId: slugParamSchema,
});

export const shapeAddMessageSchema = z.object({
  type: z.literal("shape:add"),
  roomId: slugParamSchema,
  shape: z.object({
    id: z.string().uuid(),
    data: shapeDataSchema,
  }),
});

export const shapeEraseMessageSchema = z.object({
  type: z.literal("shape:erase"),
  roomId: slugParamSchema,
  ids: z.array(z.string().uuid()).min(1).max(500),
});

export const chatMessageSchema = z.object({
  type: z.literal("chat"),
  roomId: slugParamSchema,
  message: z.string().trim().min(1).max(2000),
});

export const clientMessageSchema = z.discriminatedUnion("type", [
  joinRoomMessageSchema,
  leaveRoomMessageSchema,
  shapeAddMessageSchema,
  shapeEraseMessageSchema,
  chatMessageSchema,
]);

export type ClientMessage = z.infer<typeof clientMessageSchema>;

export interface RoomMemberInfo {
  userId: string;
  username: string;
}

export type WsErrorCode =
  | "invalid_json"
  | "invalid_message"
  | "room_not_found"
  | "not_in_room"
  | "room_limit"
  | "rate_limited"
  | "internal";

export type ServerMessage =
  | {
      type: "joined";
      roomId: string;
      shapes: ShapeRecord[];
      members: RoomMemberInfo[];
    }
  | {
      type: "shape:added";
      roomId: string;
      shape: ShapeRecord;
    }
  | {
      type: "shape:erased";
      roomId: string;
      ids: string[];
      byUserId: string;
    }
  | {
      type: "presence";
      roomId: string;
      members: RoomMemberInfo[];
    }
  | {
      type: "chat";
      roomId: string;
      message: string;
      userId?: string;
      createdAt?: string;
    }
  | {
      type: "error";
      code: WsErrorCode;
      message: string;
      roomId?: string;
    };
