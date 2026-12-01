/*
The plan:
1. when a user connects to the ws server we get their ws object which we add to the users array
2. then if the user wants to join a room (rather subscribe to a room) it sends us a specific message configured by the developer and we add the entry to the users array
3. then when multiple users joined a specifc room and a user sends a message to a specific room we iterate through the users array and see who all users are subscribed to that specific room and we broadcast those messages to them only
4. when a user leaves or disconnects from the server we just remove them from the users array
5. {type: "join_room, roomId: slug"}
 */
import "dotenv/config";
import WebSocket from "ws";
import { WebSocketServer } from "ws";
import * as cookie from "cookie";
import { JWT_SECRET, PORT } from "./config/env";
import { verifyToken } from "@repo/auth/jwt";

const wss = new WebSocketServer({ port: parseInt(PORT) });

export interface User {
  userId: string;
  rooms: string[];
  ws: WebSocket;
}

const users: User[] = [];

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

  users.push({
    userId: userId,
    rooms: [],
    ws: ws,
  });

  ws.on("message", function message(data) {
    let parsedData: any;
    try {
      parsedData = JSON.parse(data as unknown as string);
    } catch {
      ws.send(JSON.stringify({ type: "error", message: "Invalid JSON" }));
      return;
    }

    if (typeof parsedData !== "object" || parsedData === null) {
      ws.send(JSON.stringify({ type: "error", message: "Invalid message" }));
      return;
    }

    //TODO: extract the room joining leaving events

    if (parsedData.type === "join_room") {
      const user = users.find((x) => x.ws === ws);
      // TODO: check if the user is already subscribed to the specific room or not
      // TODO: check whether the specific rooms already exists or not in the database
      user?.rooms.push(parsedData.roomId);
    }

    if (parsedData.type === "leave_room") {
      const user = users.find((x) => x.ws === ws);
      if (!user) return;
      user.rooms = user.rooms.filter((x) => x !== parsedData.roomId);
    }

    if (parsedData.type === "chat") {
      const roomId = parsedData.roomId;
      // TODO: check the message (if the message is too long and other checks)
      const message = parsedData.message;
      // TODO: persisting chats to the DB
      // TODO: no auth (the server does not check whether the sender is eligible to send the message to a specific room or not)
      users.forEach((user) => {
        if (user.rooms.includes(roomId)) {
          user.ws.send(
            JSON.stringify({
              type: "chat",
              message: message,
              roomId: roomId,
            }),
          );
        }
      });
    }
  });

  ws.send("something");
});
