import { initDraw } from "@/draw";
import { useEffect, useRef } from "react";

export default function Canvas({
  roomSlug,
  socket,
}: {
  roomSlug: string;
  socket: WebSocket;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    initDraw(canvasRef.current, roomSlug, socket);
  }, [roomSlug, socket]);

  return (
    <div>
      <canvas ref={canvasRef} width={1080} height={720}></canvas>
    </div>
  );
}
