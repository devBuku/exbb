import express, { Express, Request, Response } from "express";
import authRouter from "./routes/auth.routes";
import { errorMiddleware } from "./controllers/error.middleware";

const app: Express = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/auth", authRouter);

app.get("/health", function (req: Request, res: Response) {
  res.status(200).json({ message: "I am healthy!" });
});
app.use(errorMiddleware);

const port = 3001;
app.listen(port, function () {
  console.log(`Server is listening on port: ${port}`);
});
