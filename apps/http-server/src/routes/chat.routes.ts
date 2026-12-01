import { Router } from "express";
import { authGuard } from "../middlewares/auth.middleware";
import { getChats } from "../controllers/chat.controllers";

const chatRouter = Router();

chatRouter.get("/:roomSlug", authGuard, getChats);

export default chatRouter;
