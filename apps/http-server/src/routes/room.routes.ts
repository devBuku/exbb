import { Router } from "express";
import { authGuard } from "../middlewares/auth.middleware";
import {
  createRoom,
  getRoom,
  getRoomShapes,
  joinRoom,
  leaveRoom,
  listRooms,
} from "../controllers/room.controllers";

const roomRouter = Router();

roomRouter.get("/", authGuard, listRooms);
roomRouter.post("/create", authGuard, createRoom);
roomRouter.get("/:slug", authGuard, getRoom);
roomRouter.post("/:slug/join", authGuard, joinRoom);
roomRouter.post("/:slug/leave", authGuard, leaveRoom);
roomRouter.get("/:slug/shapes", authGuard, getRoomShapes);

export default roomRouter;
