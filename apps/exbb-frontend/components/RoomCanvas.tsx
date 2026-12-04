"use client";

import { Avatar } from "@repo/ui/avatar";
import type { RoomMemberInfo } from "@repo/validation/ws";
import { ArrowLeft, Check, Download, Link2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Canvas from "./Canvas";
import StatusBadge from "./StatusBadge";
import Toolbar, { STROKE_COLORS, STROKE_WIDTHS } from "./Toolbar";
import { useSession } from "./SessionProvider";
import {
  createCanvasEngine,
  type CanvasEngine,
  type HistoryState,
  type Tool,
} from "@/draw/engine";
import { useRoomSocket } from "@/hooks/useRoomSocket";

const iconButtonClass =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-black/10 px-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-zinc-800";

const toolByKey: Record<string, Tool> = {
  v: "move",
  r: "rect",
  o: "ellipse",
  a: "arrow",
  p: "freehand",
  e: "eraser",
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

export default function RoomCanvas({ roomSlug }: { roomSlug: string }) {
  const router = useRouter();
  const { user, logout } = useSession();
  const { status, send, subscribe } = useRoomSocket(roomSlug);
  const [members, setMembers] = useState<RoomMemberInfo[]>([]);
  const [tool, setTool] = useState<Tool>("move");
  const [stroke, setStroke] = useState(STROKE_COLORS[0]!);
  const [strokeWidth, setStrokeWidth] = useState(STROKE_WIDTHS[1]!);
  const [history, setHistory] = useState<HistoryState>({
    canUndo: false,
    canRedo: false,
  });
  const [roomError, setRoomError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<CanvasEngine | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = createCanvasEngine({
      container,
      roomSlug,
      send,
      onHistoryChange: setHistory,
    });
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [roomSlug, send]);

  useEffect(
    () =>
      subscribe((message) => {
        engineRef.current?.applyMessage(message);
        if (message.type === "joined" || message.type === "presence") {
          setMembers(message.members);
        }
        if (message.type === "error" && message.code === "room_not_found") {
          setRoomError("This room does not exist or has been deleted.");
        }
      }),
    [subscribe],
  );

  useEffect(() => {
    engineRef.current?.setTool(tool);
  }, [tool]);

  useEffect(() => {
    engineRef.current?.setStroke(stroke);
  }, [stroke]);

  useEffect(() => {
    engineRef.current?.setStrokeWidth(strokeWidth);
  }, [strokeWidth]);

  useEffect(() => {
    if (status === "unauthorized") {
      router.replace(
        `/signin?next=${encodeURIComponent(`/canvas/${roomSlug}`)}`,
      );
    }
  }, [roomSlug, router, status]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isEditableTarget(event.target)) return;
      const key = event.key.toLowerCase();

      if ((event.metaKey || event.ctrlKey) && key === "z") {
        event.preventDefault();
        if (event.shiftKey) engineRef.current?.redo();
        else engineRef.current?.undo();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && key === "y") {
        event.preventDefault();
        engineRef.current?.redo();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const nextTool = toolByKey[key];
      if (nextTool) setTool(nextTool);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    },
    [],
  );

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  const offline = status === "reconnecting" || status === "closed";

  return (
    <div className="flex h-dvh flex-col bg-[#faf9f7] text-zinc-900 dark:bg-[#0b0b0d] dark:text-zinc-100">
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-black/10 bg-white/80 px-3 backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/80">
        <Link
          href="/dashboard"
          aria-label="Back to dashboard"
          className="inline-flex h-8 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <ArrowLeft className="size-4" />
          <span className="hidden sm:inline">Dashboard</span>
        </Link>

        <div className="min-w-0 truncate text-sm font-semibold">{roomSlug}</div>

        <div className="flex items-center gap-1.5">
          {members.length > 0 && (
            <div className="hidden -space-x-1.5 md:flex">
              {members.slice(0, 4).map((member) => (
                <Avatar key={member.userId} name={member.username} size="sm" />
              ))}
            </div>
          )}

          <StatusBadge status={status} />

          <button
            type="button"
            onClick={() => void copyInvite()}
            aria-label="Copy invite link"
            title="Copy invite link"
            className={iconButtonClass}
          >
            {copied ? (
              <Check className="size-4 text-emerald-600" />
            ) : (
              <Link2 className="size-4" />
            )}
            <span className="hidden lg:inline">
              {copied ? "Copied" : "Copy invite link"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.exportPng()}
            aria-label="Export board as PNG"
            title="Export as PNG"
            className={iconButtonClass}
          >
            <Download className="size-4" />
            <span className="hidden lg:inline">Export</span>
          </button>

          <details className="relative">
            <summary
              aria-label="User menu"
              className="flex cursor-pointer list-none items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
            >
              <Avatar name={user?.username ?? "You"} size="sm" />
            </summary>
            <div className="absolute right-0 z-10 mt-2 w-44 rounded-xl border border-black/10 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-zinc-900">
              <p className="truncate px-2 py-1 text-xs text-zinc-500 dark:text-zinc-400">
                {user?.username}
              </p>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:hover:bg-zinc-800"
              >
                Sign out
              </button>
            </div>
          </details>
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden">
        <Canvas containerRef={containerRef} />

        <Toolbar
          tool={tool}
          stroke={stroke}
          strokeWidth={strokeWidth}
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          onToolChange={setTool}
          onStrokeChange={setStroke}
          onStrokeWidthChange={setStrokeWidth}
          onUndo={() => engineRef.current?.undo()}
          onRedo={() => engineRef.current?.redo()}
        />

        {offline && (
          <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center">
            <span className="rounded-full bg-white px-3 py-1 text-xs text-zinc-600 shadow dark:bg-zinc-900 dark:text-zinc-300">
              Connection lost. Retrying…
            </span>
          </div>
        )}

        {roomError && (
          <div className="absolute inset-0 grid place-items-center bg-[#faf9f7]/80 p-6 backdrop-blur-sm dark:bg-[#0b0b0d]/80">
            <div className="max-w-sm rounded-2xl border border-black/10 bg-white p-6 text-center shadow-lg dark:border-white/10 dark:bg-zinc-900">
              <h1 className="font-semibold">Room not found</h1>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                {roomError}
              </p>
              <Link
                href="/dashboard"
                className="mt-4 inline-flex rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
              >
                Back to dashboard
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
