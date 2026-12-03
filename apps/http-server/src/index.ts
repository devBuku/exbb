import "dotenv/config";
import express, { Express, Request, Response } from "express";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.routes";
import { errorMiddleware } from "./middlewares/error.middleware";
import roomRouter from "./routes/room.routes";
import { PORT } from "./config/env";
import { HTTP_STATUS } from "./constants/http";
import chatRouter from "./routes/chat.routes";

export const app: Express = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Let the frontend on port 3000 call the API with the auth cookie.
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "http://localhost:3000");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");

  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }

  next();
});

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
