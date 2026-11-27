import { Router } from "express";
import { authGuard } from "../middlewares/auth.middleware";

const roomRouter = Router();

roomRouter.post("/create", authGuard, function (req, res) {
  res.json("Dummy Data!");
});

export default roomRouter;