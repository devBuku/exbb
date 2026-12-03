import { Request, Response } from "express";
import { z } from "zod";
import prisma from "@repo/database/client";
import { HTTP_STATUS } from "../constants/http";
import responseMessage from "../constants/response-message";
import { ApiError } from "../utils/api-error";
import { requireRoomMember } from "../utils/room-access";

const chatQuerySchema = z.object({
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const getChats = async function (req: Request, res: Response) {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, responseMessage.UNAUTHORIZED);
  }

  const parsedQuery = chatQuerySchema.safeParse(req.query);
  if (!parsedQuery.success) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Validation failed",
      parsedQuery.error.issues,
    );
  }

  const roomSlug = Array.isArray(req.params.roomSlug)
    ? req.params.roomSlug[0]
    : req.params.roomSlug;
  const { room } = await requireRoomMember(roomSlug, userId);

  const { before, limit } = parsedQuery.data;

  const chats = await prisma.chat.findMany({
    where: {
      roomId: room.id,
      ...(before !== undefined ? { id: { lt: before } } : {}),
    },
    orderBy: { id: "asc" },
    take: limit,
  });

  res.status(HTTP_STATUS.OK).json({ chats });
};

export { getChats };
