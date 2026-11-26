import { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/api-error";
import responseMessage from "../constants/response-message";
import { verifyToken } from "@repo/auth/jwt";
import { JWTPayload } from "../types/auth.type";

const authGuard = function (req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.token;
  if (!token) {
    throw new ApiError(401, responseMessage.UNAUTHORIZED);
  }

  const decodedToken = verifyToken(token, "test") as JWTPayload; // Replace this with your actual token decoding logic

  if (!decodedToken || !decodedToken.userId) {
    throw new ApiError(401, "Invalid token");
  }

  req.user = decodedToken;
  next();
};

export { authGuard };
