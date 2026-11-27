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

const signup = function (req: Request, res: Response) {
  const parsed = signUpSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Validation failed",
      parsed.error.issues,
    );
  }

  // prisma later

  const user = { id: "1", username: "test", email: "test", password: "test" };

  const payload: JWTPayload = { userId: user.id };
  const token = generateToken(payload, JWT_SECRET);
  res.cookie("token", token, authCookieOptions);

  ApiResponse.created(res, responseMessage.SUCCESS);
};

const signin = function (req: Request, res: Response) {
  const parsed = signInSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Validation failed",
      parsed.error.issues,
    );
  }

  const user = { id: "1", username: "test", email: "test", password: "test" };

  const payload: JWTPayload = { userId: user.id };
  const token = generateToken(payload, JWT_SECRET);

  res.cookie("token", token, authCookieOptions);

  ApiResponse.ok(res, responseMessage.SUCCESS);
};

const logout = function (_req: Request, res: Response) {
  ApiResponse.ok(res, responseMessage.SUCCESS);
};

export { signup, signin, logout };
