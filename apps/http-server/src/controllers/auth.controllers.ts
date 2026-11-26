import { Request, Response } from "express";
import { signInSchema, signUpSchema } from "@repo/validation/auth";
import { generateToken } from "@repo/auth/jwt";
import { ApiError } from "../utils/api-error";
import { ApiResponse } from "../utils/api-response";
import responseMessage from "../constants/response-message";

const signup = function (req: Request, res: Response) {
  const parsed = signUpSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new ApiError(400, "Validation failed", parsed.error.issues);
  }

  // prisma later

  const user = { id: 1, username: "test", email: "test", password: "test" };

  const token = generateToken({ userId: user.id }, "test");
  res.cookie("token", token, {
    httpOnly: true,
    // secure: env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  ApiResponse.created(res, responseMessage.SUCCESS);
};

const signin = function (req: Request, res: Response) {
  const parsed = signInSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(400, "Validation failed", parsed.error.issues);
  }

  const user = { id: 1, username: "test", email: "test", password: "test" };

  const token = generateToken({ userId: user.id }, "test");

  res.cookie("token", token, {
    httpOnly: true,
    // secure: env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  ApiResponse.ok(res, responseMessage.SUCCESS);
};

const logout = function (_req: Request, res: Response) {
  ApiResponse.ok(res, responseMessage.SUCCESS);
};

export { signup, signin, logout };
