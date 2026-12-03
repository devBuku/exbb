import { Response, Request } from "express";
import { createRoomSchema } from "@repo/validation/room";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http";
import prisma from "@repo/database/client";
import { AuthRequest } from "../types/auth.type";
import { ApiResponse } from "../utils/api-response";
import responseMessage from "../constants/response-message";

const createRoom = async function (req: AuthRequest, res: Response) {
  const parsed = createRoomSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Validation failed",
      parsed.error.issues,
    );
  }

  const alreadyExists = await prisma.room.findUnique({
    where: { slug: parsed.data.slug },
  });

  if (alreadyExists)
    throw new ApiError(HTTP_STATUS.DUPLICATE_ENTRY, "Room slug already taken");

  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, responseMessage.UNAUTHORIZED);
  }

  await prisma.room
    .create({
      data: {
        slug: parsed.data.slug,
        adminId: userId,
      },
    })
    .catch((error: unknown) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        throw new ApiError(
          HTTP_STATUS.DUPLICATE_ENTRY,
          "Room slug already taken",
        );
      }
      throw error;
    });

  ApiResponse.created(res, responseMessage.SUCCESS);
};

const getId = async function (req: Request, res: Response) {
  const { slug } = req.params;
  const roomId = await prisma.room.findFirst({
    where: {
      slug: slug as string,
    },
  });
  ApiResponse.ok(res, roomId, responseMessage.SUCCESS);
};

export { createRoom, getId };
