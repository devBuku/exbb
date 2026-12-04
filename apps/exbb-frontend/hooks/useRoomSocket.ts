"use client";

import type { ClientMessage, ServerMessage } from "@repo/validation/ws";
import { useCallback, useEffect, useRef, useState } from "react";
import { WS_URL } from "@/app/config";

export type RoomSocketStatus =
  "connecting" | "open" | "reconnecting" | "closed" | "unauthorized";

type MessageHandler = (message: ServerMessage) => void;

const MAX_QUEUED_MESSAGES = 200;
const INITIAL_RECONNECT_MS = 500;
const MAX_RECONNECT_MS = 10_000;
const MAX_JITTER_MS = 250;

function parseMessage(data: unknown): ServerMessage | null {
  if (typeof data !== "string") return null;
  try {
    return JSON.parse(data) as ServerMessage;
  } catch {
    return null;
  }
}

/**
 * Owns one room WebSocket: reconnects with backoff, queues messages while
 * offline, and fans incoming messages out to subscribers.
 */
export function useRoomSocket(roomSlug: string) {
  const [status, setStatus] = useState<RoomSocketStatus>("connecting");
  const socketRef = useRef<WebSocket | null>(null);
  const handlersRef = useRef(new Set<MessageHandler>());
  const queueRef = useRef<ClientMessage[]>([]);

  const send = useCallback((message: ClientMessage) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
      return;
    }
    if (queueRef.current.length < MAX_QUEUED_MESSAGES) {
      queueRef.current.push(message);
    }
  }, []);

  const subscribe = useCallback((handler: MessageHandler) => {
    handlersRef.current.add(handler);
    return () => {
      handlersRef.current.delete(handler);
    };
  }, []);

  useEffect(() => {
    let disposed = false;
    let attempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let socket: WebSocket | null = null;

    queueRef.current = [];

    function sendNow(target: WebSocket, message: ClientMessage): void {
      if (target.readyState === WebSocket.OPEN) {
        target.send(JSON.stringify(message));
      }
    }

    function scheduleReconnect(): void {
      if (disposed) return;
      setStatus("reconnecting");
      const backoff = Math.min(
        MAX_RECONNECT_MS,
        INITIAL_RECONNECT_MS * 2 ** attempt,
      );
      attempt += 1;
      reconnectTimer = setTimeout(
        connect,
        backoff + Math.random() * MAX_JITTER_MS,
      );
    }

    function connect(): void {
      if (disposed) return;
      setStatus(attempt === 0 ? "connecting" : "reconnecting");

      const target = new WebSocket(WS_URL);
      socket = target;
      socketRef.current = target;

      target.addEventListener("open", () => {
        if (disposed) return;
        attempt = 0;
        setStatus("open");
        sendNow(target, { type: "join_room", roomId: roomSlug });
        for (const queued of queueRef.current) sendNow(target, queued);
        queueRef.current = [];
      });

      target.addEventListener("message", (event) => {
        if (disposed) return;
        const message = parseMessage(event.data);
        if (!message) return;
        for (const handler of handlersRef.current) handler(message);
      });

      target.addEventListener("close", (event) => {
        if (disposed) return;
        socketRef.current = null;
        if (event.code === 4401) {
          setStatus("unauthorized");
          return;
        }
        scheduleReconnect();
      });
    }

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== undefined) clearTimeout(reconnectTimer);
      socketRef.current = null;
      socket?.close();
    };
  }, [roomSlug]);

  return { status, send, subscribe };
}
