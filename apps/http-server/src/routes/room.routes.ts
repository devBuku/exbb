import { Router } from "express";
import { authGuard } from "../middlewares/auth.middleware";
import { createRoom } from "../controllers/room.controllers";

const roomRouter = Router();

roomRouter.post("/create", authGuard, createRoom);

export default roomRouter;
