import { Request, Response } from "express";
import { ApiError } from "../utils/api-error";
import prisma from "@repo/database/client";
import { HTTP_STATUS } from "../constants/http";

const getChats = async function (req: Request, res: Response) {
  const { roomSlug } = req.params;

  // Fetch chats from the database based on the roomSlug
  const room = await prisma.room.findUnique({
    where: { slug: roomSlug as string },
  });

  if (!room) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Room not found");
  }

  const chats = await prisma.chat.findMany({
    where: { roomId: room.id },
    orderBy: { id: "desc" },
    take: 50,
  });
  res.json({ chats });
};

export { getChats };
