import { Request, Response } from "express";
import { createRoomSchema, slugParamSchema } from "@repo/validation/room";
import prisma from "@repo/database/client";
import { ApiError } from "../utils/api-error";
import { HTTP_STATUS } from "../constants/http";
import responseMessage from "../constants/response-message";
import { requireRoomMember } from "../utils/room-access";

function requireUserId(req: Request): string {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, responseMessage.UNAUTHORIZED);
  }
  return userId;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

const listRooms = async function (req: Request, res: Response) {
  const userId = requireUserId(req);

  const memberships = await prisma.roomMember.findMany({
    where: { userId },
    orderBy: { room: { updatedAt: "desc" } },
    take: 100,
    include: {
      room: {
        include: {
          _count: {
            select: {
              members: true,
              shapes: { where: { erasedAt: null } },
            },
          },
        },
      },
    },
  });

  const rooms = memberships.map((membership) => ({
    id: membership.room.id,
    slug: membership.room.slug,
    name: membership.room.name,
    role: membership.role,
    memberCount: membership.room._count.members,
    shapeCount: membership.room._count.shapes,
    updatedAt: membership.room.updatedAt,
  }));

  res.status(HTTP_STATUS.OK).json({ rooms });
};

const createRoom = async function (req: Request, res: Response) {
  const userId = requireUserId(req);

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

  if (alreadyExists) {
    throw new ApiError(HTTP_STATUS.DUPLICATE_ENTRY, "Room slug already taken");
  }

  const room = await prisma
    .$transaction(async (tx) => {
      const created = await tx.room.create({
        data: {
          slug: parsed.data.slug,
          name: parsed.data.name ?? null,
          adminId: userId,
        },
      });
      await tx.roomMember.create({
        data: {
          roomId: created.id,
          userId,
          role: "OWNER",
        },
      });
      return created;
    })
    .catch((error: unknown) => {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(
          HTTP_STATUS.DUPLICATE_ENTRY,
          "Room slug already taken",
        );
      }
      throw error;
    });

  res.status(HTTP_STATUS.CREATED).json({ room });
};

const getRoom = async function (req: Request, res: Response) {
  requireUserId(req);

  const parsedSlug = slugParamSchema.safeParse(req.params.slug);
  if (!parsedSlug.success) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Validation failed",
      parsedSlug.error.issues,
    );
  }

  const room = await prisma.room.findUnique({
    where: { slug: parsedSlug.data },
    include: {
      _count: {
        select: {
          members: true,
          shapes: { where: { erasedAt: null } },
        },
      },
    },
  });

  if (!room) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Room not found");
  }

  res.status(HTTP_STATUS.OK).json({ room });
};

const joinRoom = async function (req: Request, res: Response) {
  const userId = requireUserId(req);

  const parsedSlug = slugParamSchema.safeParse(req.params.slug);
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

  await prisma.roomMember.upsert({
    where: {
      roomId_userId: {
        roomId: room.id,
        userId,
      },
    },
    create: {
      roomId: room.id,
      userId,
      role: "MEMBER",
    },
    update: {},
  });

  res.status(HTTP_STATUS.OK).json({ room });
};

const leaveRoom = async function (req: Request, res: Response) {
  const userId = requireUserId(req);
  const slug = Array.isArray(req.params.slug)
    ? req.params.slug[0]
    : req.params.slug;
  const { room, membership } = await requireRoomMember(slug, userId);

  if (membership.role === "OWNER") {
    const memberCount = await prisma.roomMember.count({
      where: { roomId: room.id },
    });
    if (memberCount > 1) {
      throw new ApiError(
        HTTP_STATUS.DUPLICATE_ENTRY,
        "Owner cannot leave while other members remain",
      );
    }
  }

  await prisma.roomMember.delete({
    where: {
      roomId_userId: {
        roomId: room.id,
        userId,
      },
    },
  });

  res.status(HTTP_STATUS.OK).json({ message: responseMessage.SUCCESS });
};

const getRoomShapes = async function (req: Request, res: Response) {
  const userId = requireUserId(req);
  const slug = Array.isArray(req.params.slug)
    ? req.params.slug[0]
    : req.params.slug;
  const { room } = await requireRoomMember(slug, userId);

  const shapes = await prisma.shape.findMany({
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

  res.status(HTTP_STATUS.OK).json({ shapes });
};

export { listRooms, createRoom, getRoom, joinRoom, leaveRoom, getRoomShapes };
