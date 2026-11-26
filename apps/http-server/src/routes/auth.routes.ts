import { Router } from "express";
import { logout, signin, signup } from "../controllers/auth.controllers";
import { authGuard } from "../middlewares/auth.middleware";

const authRouter = Router();

authRouter.post("/signup", signup);
authRouter.post("/signin", signin);
authRouter.get("/logout", authGuard, logout);

export default authRouter;
