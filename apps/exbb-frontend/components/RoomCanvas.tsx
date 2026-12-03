"use client";

import { WS_URL } from "@/app/config";
import { useEffect, useState } from "react";
import Canvas from "./Canvas";

export default function RoomCanvas({ roomSlug }: { roomSlug: string }) {
  const [socket, setSocket] = useState<WebSocket | null>(null);

  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    ws.onopen = () => {
      setSocket(ws);
      ws.send(
        JSON.stringify({
          type: "join_room",
          roomId: roomSlug,
        }),
      );
    };

    return () => ws.close();
  }, [roomSlug]);

  if (!socket) {
    return <div>Connecting to the server....</div>;
  }

  return <Canvas roomSlug={roomSlug} socket={socket} />;
}
