import { Request, Response } from "express";
import { signInSchema, signUpSchema } from "@repo/validation/auth";
import { generateToken } from "@repo/auth/jwt";
import { hashPassword, isHashed, verifyPassword } from "@repo/auth/password";
import type { JWTPayload } from "@repo/auth/types";
import prisma from "@repo/database/client";
import { ApiError } from "../utils/api-error";
import responseMessage from "../constants/response-message";
import { HTTP_STATUS } from "../constants/http";
import { JWT_SECRET } from "../config/env";
import { authCookieOptions, clearAuthCookieOptions } from "../config/cookie";

let cachedDummyHash: string | null = null;

async function getDummyHash(): Promise<string> {
  if (!cachedDummyHash) {
    cachedDummyHash = await hashPassword("dummy-password-for-timing");
  }
  return cachedDummyHash;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

const signup = async function (req: Request, res: Response) {
  const parsed = signUpSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Validation failed",
      parsed.error.issues,
    );
  }

  const alreadyExists = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });

  if (alreadyExists) {
    throw new ApiError(HTTP_STATUS.DUPLICATE_ENTRY, "User already exists");
  }

  const hashedPassword = await hashPassword(parsed.data.password);

  const user = await prisma.user
    .create({
      data: {
        email: parsed.data.email,
        username: parsed.data.username,
        password: hashedPassword,
      },
      select: {
        id: true,
        email: true,
        username: true,
      },
    })
    .catch((error: unknown) => {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(HTTP_STATUS.DUPLICATE_ENTRY, "User already exists");
      }
      throw error;
    });

  const payload: JWTPayload = { userId: user.id };
  const token = generateToken(payload, JWT_SECRET);
  res.cookie("token", token, authCookieOptions);

  res.status(HTTP_STATUS.CREATED).json({ user });
};

const signin = async function (req: Request, res: Response) {
  const parsed = signInSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Validation failed",
      parsed.error.issues,
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });

  if (!user) {
    // Run a dummy compare so unknown emails follow a similar timing path.
    await verifyPassword(parsed.data.password, await getDummyHash());
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid email or password");
  }

  if (isHashed(user.password)) {
    const valid = await verifyPassword(parsed.data.password, user.password);
    if (!valid) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid email or password");
    }
  } else {
    if (user.password !== parsed.data.password) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid email or password");
    }
    const rehashed = await hashPassword(parsed.data.password);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: rehashed },
    });
  }

  const payload: JWTPayload = { userId: user.id };
  const token = generateToken(payload, JWT_SECRET);
  res.cookie("token", token, authCookieOptions);

  res.status(HTTP_STATUS.OK).json({
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
    },
  });
};

const me = async function (req: Request, res: Response) {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, responseMessage.UNAUTHORIZED);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      username: true,
    },
  });

  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, responseMessage.UNAUTHORIZED);
  }

  res.status(HTTP_STATUS.OK).json({ user });
};

const logout = function (_req: Request, res: Response) {
  res.clearCookie("token", clearAuthCookieOptions);
  res.status(HTTP_STATUS.OK).json({ message: responseMessage.SUCCESS });
};

export { signup, signin, me, logout };
