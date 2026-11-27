import "dotenv/config";
import express, { Express, Request, Response } from "express";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.routes";
import { errorMiddleware } from "./controllers/error.middleware";
import roomRouter from "./routes/room.routes";
import { PORT } from "./config/env";
import { HTTP_STATUS } from "./constants/http";

const app: Express = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/api/auth", authRouter);
app.use("/api/room", roomRouter);

app.get("/health", function (req: Request, res: Response) {
  res.status(HTTP_STATUS.OK).json({ message: "I am healthy!" });
});
app.use(errorMiddleware);

app.listen(PORT, function () {
  console.log(`Server is listening on port: ${PORT}`);
});
