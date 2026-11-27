import "dotenv/config";
import { WebSocketServer } from "ws";
import * as cookie from "cookie";
import { JWT_SECRET, PORT } from "./config/env";
import { verifyToken } from "@repo/auth/jwt";

const wss = new WebSocketServer({ port: parseInt(PORT) });

const checkUser = function (token: string) {
  return verifyToken(token, JWT_SECRET)?.userId;
};

wss.on("connection", function connection(ws, request) {
  ws.on("error", console.error);

  const cookies = cookie.parseCookie(request.headers.cookie || "");
  const token = cookies.token;

  if (!token) {
    ws.send("Unauthorized: connection closed!!");
    ws.close();
    return;
  }
  const userId = checkUser(token);

  if (!userId) {
    ws.close();
    return;
  }

  ws.on("message", function message(data) {
    console.log("received: %s", data);
    ws.send("sent: " + data);
  });

  ws.send("something");
});
