import "dotenv/config";
import express, { Express, Request, Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.routes";
import { errorMiddleware } from "./middlewares/error.middleware";
import roomRouter from "./routes/room.routes";
import { FRONTEND_URL, PORT } from "./config/env";
import { HTTP_STATUS } from "./constants/http";
import chatRouter from "./routes/chat.routes";

export const app: Express = express();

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

app.use("/api/auth", authRouter);
app.use("/api/room", roomRouter);
app.use("/api/chat", chatRouter);

app.get("/health", function (req: Request, res: Response) {
  res.status(HTTP_STATUS.OK).json({ message: "I am healthy!" });
});
app.use(errorMiddleware);

export const server = app.listen(PORT, function () {
  console.log(`Server is listening on port: ${PORT}`);
});
