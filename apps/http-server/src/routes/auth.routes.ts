import { Router } from "express";
import rateLimit from "express-rate-limit";
import { logout, me, signin, signup } from "../controllers/auth.controllers";
import { authGuard } from "../middlewares/auth.middleware";
import responseMessage from "../constants/response-message";

export function createAuthRouter(enableRateLimit: boolean): Router {
  const authRouter = Router();

  const signinLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: responseMessage.TO_MANY_REQUESTS },
  });

  const signupLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: responseMessage.TO_MANY_REQUESTS },
  });

  if (enableRateLimit) {
    authRouter.post("/signup", signupLimiter, signup);
    authRouter.post("/signin", signinLimiter, signin);
  } else {
    authRouter.post("/signup", signup);
    authRouter.post("/signin", signin);
  }

  authRouter.get("/me", authGuard, me);
  authRouter.post("/logout", logout);

  return authRouter;
}
