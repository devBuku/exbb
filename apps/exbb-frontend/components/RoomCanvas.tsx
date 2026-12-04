"use client";

import { Avatar } from "@repo/ui/avatar";
import type { RoomMemberInfo } from "@repo/validation/ws";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Canvas from "./Canvas";
import StatusBadge from "./StatusBadge";
import Toolbar from "./Toolbar";
import type { Tool } from "@/draw/engine";
import { useRoomSocket } from "@/hooks/useRoomSocket";

export default function RoomCanvas({ roomSlug }: { roomSlug: string }) {
  const router = useRouter();
  const { status, send, subscribe } = useRoomSocket(roomSlug);
  const [members, setMembers] = useState<RoomMemberInfo[]>([]);
  const [tool, setTool] = useState<Tool>("rect");
  const [roomError, setRoomError] = useState<string | null>(null);
  const stroke = "#6366f1";

  useEffect(() => {
    if (status === "unauthorized") {
      router.replace(
        `/signin?next=${encodeURIComponent(`/canvas/${roomSlug}`)}`,
      );
    }
  }, [roomSlug, router, status]);

  useEffect(
    () =>
      subscribe((message) => {
        if (message.type === "joined" || message.type === "presence") {
          setMembers(message.members);
        }
        if (message.type === "error" && message.code === "room_not_found") {
          setRoomError("This room does not exist or has been deleted.");
        }
      }),
    [subscribe],
  );

  const offline = status === "reconnecting" || status === "closed";

  return (
    <div className="flex h-dvh flex-col bg-[#faf9f7] text-zinc-900 dark:bg-[#0b0b0d] dark:text-zinc-100">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-black/10 bg-white/80 px-3 backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/80">
        <Link
          href="/dashboard"
          aria-label="Back to dashboard"
          className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <ArrowLeft className="size-4" />
          <span className="hidden sm:inline">Dashboard</span>
        </Link>

        <div className="min-w-0 truncate text-sm font-semibold">{roomSlug}</div>

        <div className="flex items-center gap-2">
          {members.length > 0 && (
            <div className="hidden -space-x-1.5 sm:flex">
              {members.slice(0, 4).map((member) => (
                <Avatar key={member.userId} name={member.username} size="sm" />
              ))}
            </div>
          )}
          <StatusBadge status={status} />
        </div>
      </header>

      <main className="relative flex-1">
        <Canvas
          roomSlug={roomSlug}
          send={send}
          subscribe={subscribe}
          tool={tool}
          stroke={stroke}
        />
        <Toolbar tool={tool} onChange={setTool} />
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
        {offline && (
          <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center">
            <span className="rounded-full bg-white px-3 py-1 text-xs text-zinc-600 shadow dark:bg-zinc-900 dark:text-zinc-300">
              Connection lost. Retrying…
            </span>
          </div>
        )}
      </main>
    </div>
  );
}
