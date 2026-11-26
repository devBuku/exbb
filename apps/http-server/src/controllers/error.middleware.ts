import { NextFunction, Request, Response } from "express";
import responseMessage from "../constants/response-message";
import { ApiError } from "../utils/api-error";

const errorMiddleware = function (
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      message: err.message,
      errors: err.errors,
    });
    return;
  }

  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({
      message: "Invalid JSON body",
    });
    return;
  }

  console.error(err);
  res.status(500).json({
    message: responseMessage.SOMETHIN_WENT_WRONG,
  });
};

export { errorMiddleware };
