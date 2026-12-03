import express, { Express, Request, Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { createAuthRouter } from "./routes/auth.routes";
import { errorMiddleware } from "./middlewares/error.middleware";
import roomRouter from "./routes/room.routes";
import { FRONTEND_URL, NODE_ENV } from "./config/env";
import { HTTP_STATUS } from "./constants/http";
import chatRouter from "./routes/chat.routes";

export interface CreateAppOptions {
  enableRateLimit?: boolean;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const { enableRateLimit = NODE_ENV !== "test" } = options;
  const app: Express = express();

  app.use(helmet());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // FRONTEND_URL can be a comma-separated list of allowed origins.
  const allowedOrigins = FRONTEND_URL.split(",").map((origin) => origin.trim());

  // Allow the frontend to call the API with the auth cookie.
  app.use(
    cors({
      origin(origin, callback) {
        // Requests without an Origin header (curl, server-to-server) are allowed.
        callback(null, !origin || allowedOrigins.includes(origin));
      },
      credentials: true,
    }),
  );

  app.use("/api/auth", createAuthRouter(enableRateLimit));
  app.use("/api/room", roomRouter);
  app.use("/api/chat", chatRouter);

  app.get("/health", function (_req: Request, res: Response) {
    res.status(HTTP_STATUS.OK).json({ message: "I am healthy!" });
  });

  app.use(errorMiddleware);

  return app;
}
