import { Response } from "express";
import { HTTP_STATUS } from "../constants/http";

class ApiResponse<T> {
  statusCode?: number;
  data?: T;
  message?: string | object;
  success?: boolean;

  constructor(statusCode?: number, data?: T, message?: string | object) {
    if (statusCode) this.statusCode = statusCode;
    if (data !== undefined) this.data = data;
    if (message) this.message = message;
    if (statusCode) this.success = statusCode < HTTP_STATUS.BAD_REQUEST;
  }

  //  2xx Success Responses

  static ok<T>(res: Response, data?: T, message?: string): void {
    if (data !== undefined && data !== null) {
      res.status(HTTP_STATUS.OK).json(data);
    } else if (message) {
      res.status(HTTP_STATUS.OK).json({ message });
    } else {
      res.status(HTTP_STATUS.OK).send();
    }
  }

  static created(res: Response, message?: string, location?: string): void {
    if (location) res.location(location);
    if (message) {
      res.status(HTTP_STATUS.CREATED).json({ message });
    } else {
      res.status(HTTP_STATUS.CREATED).send();
    }
  }

  static accepted(res: Response): void {
    res.status(HTTP_STATUS.ACCEPTED).send();
  }

  static noContent(res: Response): void {
    res.status(HTTP_STATUS.NO_CONTENT).send();
  }
}

export { ApiResponse };
