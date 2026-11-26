import { Request } from "express";

export interface JWTPayload {
  userId: string;
}

export interface AuthRequest extends Request {
  user?: JWTPayload;
}
