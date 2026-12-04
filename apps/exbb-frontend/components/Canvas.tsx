"use client";

import type { ClientMessage, ServerMessage } from "@repo/validation/ws";
import { useEffect, useRef } from "react";
import {
  createCanvasEngine,
  type CanvasEngine,
  type Tool,
} from "@/draw/engine";

interface CanvasProps {
  roomSlug: string;
  send: (message: ClientMessage) => void;
  subscribe: (handler: (message: ServerMessage) => void) => () => void;
  tool: Tool;
  stroke: string;
}

export default function Canvas({
  roomSlug,
  send,
  subscribe,
  tool,
  stroke,
}: CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<CanvasEngine | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = createCanvasEngine({ container, roomSlug, send });
    engineRef.current = engine;
    const unsubscribe = subscribe((message) => engine.applyMessage(message));

    return () => {
      unsubscribe();
      engine.destroy();
      engineRef.current = null;
    };
  }, [roomSlug, send, subscribe]);

  useEffect(() => {
    engineRef.current?.setTool(tool);
  }, [tool]);

  useEffect(() => {
    engineRef.current?.setStroke(stroke);
  }, [stroke]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Drawing board"
      className="absolute inset-0 overflow-hidden bg-[#fbfaf8] bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-[size:22px_22px] dark:bg-[#101013] dark:bg-[radial-gradient(#3f3f46_1px,transparent_1px)]"
    />
  );
}
