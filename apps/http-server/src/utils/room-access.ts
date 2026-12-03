import prisma from "@repo/database/client";
import { slugParamSchema } from "@repo/validation/room";
import { HTTP_STATUS } from "../constants/http";
import { ApiError } from "./api-error";

export interface RoomAccess {
  room: {
    id: number;
    slug: string;
    name: string | null;
    adminId: string;
  };
  membership: {
    id: number;
    roomId: number;
    userId: string;
    role: "OWNER" | "MEMBER";
  };
}

export async function requireRoomMember(
  rawSlug: string | undefined,
  userId: string,
): Promise<RoomAccess> {
  const parsedSlug = slugParamSchema.safeParse(rawSlug);
  if (!parsedSlug.success) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Validation failed",
      parsedSlug.error.issues,
    );
  }

  const room = await prisma.room.findUnique({
    where: { slug: parsedSlug.data },
  });

  if (!room) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Room not found");
  }

  const membership = await prisma.roomMember.findUnique({
    where: {
      roomId_userId: {
        roomId: room.id,
        userId,
      },
    },
  });

  if (!membership) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Not a member of this room");
  }

  return { room, membership };
}
