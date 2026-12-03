import { initDraw } from "@/draw";
import { useEffect, useRef } from "react";
export default function Canvas({ roomSlug }: { roomSlug: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvasRef.current) {
      initDraw(canvasRef.current, roomSlug, socket);
    }
  }, [canvasRef]);
  return (
    <div>
      <canvas ref={canvasRef} width={1080} height={720}></canvas>
    </div>
  );
}
