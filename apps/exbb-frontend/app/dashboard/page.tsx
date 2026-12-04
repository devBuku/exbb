"use client";

import { Avatar } from "@repo/ui/avatar";
import { Button } from "@repo/ui/button";
import Logo from "@repo/ui/logo";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CreateRoomForm from "@/components/dashboard/CreateRoomForm";
import JoinRoomForm from "@/components/dashboard/JoinRoomForm";
import RoomCard, { type RoomSummary } from "@/components/dashboard/RoomCard";
import { ProtectedGuard, useSession } from "@/components/SessionProvider";
import { ApiClientError, apiFetch } from "@/lib/api";

function DashboardShell() {
  const { user, logout } = useSession();
  const router = useRouter();
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [openingSlug, setOpeningSlug] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadRooms() {
      setLoading(true);
      setError(null);
      try {
        const data = await apiFetch<{ rooms: RoomSummary[] }>("/api/room", {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) setRooms(data.rooms);
      } catch (caught) {
        if (!controller.signal.aborted) {
          setError(
            caught instanceof ApiClientError
              ? caught.message
              : "Could not load your rooms.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadRooms();
    return () => controller.abort();
  }, [reloadKey]);

  async function openRoom(slug: string) {
    setOpeningSlug(slug);
    setError(null);
    try {
      await apiFetch(`/api/room/${slug}/join`, { method: "POST" });
      router.push(`/canvas/${slug}`);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Could not open the room.",
      );
      setOpeningSlug(null);
    }
  }

  function goToRoom(slug: string) {
    router.push(`/canvas/${slug}`);
  }

  return (
    <div className="min-h-screen bg-[#faf9f7] text-zinc-900 dark:bg-[#0b0b0d] dark:text-zinc-100">
      <header className="border-b border-black/10 bg-white/80 backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <Avatar name={user?.username ?? "You"} />
            <span className="hidden text-sm text-zinc-600 sm:inline dark:text-zinc-300">
              {user?.username}
            </span>
            <Button variant="secondary" size="sm" onClick={() => void logout()}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Your rooms
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Open a board or start a new one.
            </p>
          </div>
          <Button size="sm" onClick={() => setShowCreate((value) => !value)}>
            <Plus className="size-4" />
            New room
          </Button>
        </div>

        {showCreate && (
          <div className="mt-6 max-w-md">
            <CreateRoomForm
              onCreated={goToRoom}
              onCancel={() => setShowCreate(false)}
            />
          </div>
        )}

        {error && (
          <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            <span>{error}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Retry
            </Button>
          </div>
        )}

        <section className="mt-8" aria-busy={loading}>
          {loading ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Loading rooms…
            </p>
          ) : rooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/15 p-10 text-center dark:border-white/15">
              <p className="font-medium">No rooms yet.</p>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                Create one to start drawing.
              </p>
              <Button
                size="sm"
                className="mt-4"
                onClick={() => setShowCreate(true)}
              >
                <Plus className="size-4" />
                New room
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map((room) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  pending={openingSlug === room.slug}
                  onOpen={(slug) => void openRoom(slug)}
                />
              ))}
            </div>
          )}
        </section>

        <div className="mt-10 max-w-md">
          <JoinRoomForm onJoined={goToRoom} />
        </div>
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedGuard>
      <DashboardShell />
    </ProtectedGuard>
  );
}
