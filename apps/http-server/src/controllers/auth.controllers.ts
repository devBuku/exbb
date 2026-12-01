import { Request, Response } from "express";
import { signInSchema, signUpSchema } from "@repo/validation/auth";
import { generateToken } from "@repo/auth/jwt";
import type { JWTPayload } from "@repo/auth/types";
import { ApiError } from "../utils/api-error";
import { ApiResponse } from "../utils/api-response";
import responseMessage from "../constants/response-message";
import { HTTP_STATUS } from "../constants/http";
import { JWT_SECRET } from "../config/env";
import { authCookieOptions } from "../config/cookie";
import prisma from "@repo/database/client";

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

  if (alreadyExists)
    throw new ApiError(HTTP_STATUS.DUPLICATE_ENTRY, "User already exists");

  const user = await prisma.user
    .create({
      // TODO: Hash the password
      data: parsed.data,
    })
    .catch((error: unknown) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        throw new ApiError(HTTP_STATUS.DUPLICATE_ENTRY, "User already exists");
      }
      throw error;
    });

  const payload: JWTPayload = { userId: user.id };
  const token = generateToken(payload, JWT_SECRET);
  res.cookie("token", token, authCookieOptions);

  ApiResponse.created(res, responseMessage.SUCCESS);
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

  if (!user || user.password !== parsed.data.password) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid email or password");
  }

  const payload: JWTPayload = { userId: user.id };
  const token = generateToken(payload, JWT_SECRET);

  res.cookie("token", token, authCookieOptions);

  ApiResponse.ok(res, responseMessage.SUCCESS);
};

const logout = function (_req: Request, res: Response) {
  // res.clearCookie('token');
  ApiResponse.ok(res, responseMessage.SUCCESS);
};

export { signup, signin, logout };
