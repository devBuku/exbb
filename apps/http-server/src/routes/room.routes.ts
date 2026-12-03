import { Router } from "express";
import { authGuard } from "../middlewares/auth.middleware";
import { createRoom, getId } from "../controllers/room.controllers";

const roomRouter = Router();

roomRouter.post("/create", authGuard, createRoom);
roomRouter.get("/:slug", authGuard, getId);

export default roomRouter;
