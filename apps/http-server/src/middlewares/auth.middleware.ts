import { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/api-error";
import responseMessage from "../constants/response-message";
import { HTTP_STATUS } from "../constants/http";
import { verifyToken } from "@repo/auth/jwt";
import { JWTPayload } from "../types/auth.type";
import { JWT_SECRET } from "../config/env";

const authGuard = function (req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.token;

  if (!token) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, responseMessage.UNAUTHORIZED);
  }

  const decodedToken = verifyToken(token, JWT_SECRET) as JWTPayload;

  if (!decodedToken || !decodedToken.userId) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid token");
  }

  req.user = decodedToken;
  next();
};

export { authGuard };
