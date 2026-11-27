import { Request } from "express";
import type { JWTPayload } from "@repo/auth/types";

export interface AuthRequest extends Request {
  user?: JWTPayload;
}
