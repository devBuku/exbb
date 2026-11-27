import "dotenv/config";
import { WebSocketServer } from "ws";
import { PORT } from "./config/env";

const wss = new WebSocketServer({ port: parseInt(PORT) });

wss.on("connection", function connection(ws) {
  ws.on("error", console.error);

  ws.on("message", function message(data) {
    console.log("received: %s", data);
    ws.send("sent: " + data);
  });

  ws.send("something");
});
