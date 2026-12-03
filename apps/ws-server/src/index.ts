// Protocol: authenticated cookie handshake + Origin check; join_room -> joined snapshot;
// shape:add / shape:erase / chat persist to Postgres then broadcast to room subscribers.
import "dotenv/config";
import { NODE_ENV, PORT } from "./config/env";
import { createWsServer } from "./server";

export const { wss, clients, rooms } = createWsServer({
  port: Number.parseInt(PORT, 10),
});

if (NODE_ENV !== "test") {
  const shutdown = () => {
    for (const ws of wss.clients) {
      ws.terminate();
    }
    wss.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
