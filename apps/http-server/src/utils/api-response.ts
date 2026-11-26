import { Response } from "express";

class ApiResponse<T> {
  statusCode?: number;
  data?: T;
  message?: string | object;
  success?: boolean;

  constructor(statusCode?: number, data?: T, message?: string | object) {
    if (statusCode) this.statusCode = statusCode;
    if (data !== undefined) this.data = data;
    if (message) this.message = message;
    if (statusCode) this.success = statusCode < 400;
  }

  //  2xx Success Responses

  static ok<T>(res: Response, data?: T, message?: string): void {
    if (data !== undefined && data !== null) {
      res.status(200).json(data);
    } else if (message) {
      res.status(200).json({ message });
    } else {
      res.status(200).send();
    }
  }

  static created(res: Response, message?: string, location?: string): void {
    if (location) res.location(location);
    if (message) {
      res.status(201).json({ message });
    } else {
      res.status(201).send();
    }
  }

  static accepted(res: Response): void {
    res.status(202).send();
  }

  static noContent(res: Response): void {
    res.status(204).send();
  }
}

export { ApiResponse };
