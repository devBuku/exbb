"use client";

import { Button } from "@repo/ui/button";
import Field from "@repo/ui/input";
import { slugParamSchema } from "@repo/validation/room";
import { useState, type FormEvent } from "react";
import { ApiClientError, apiFetch } from "@/lib/api";

export default function JoinRoomForm({
  onJoined,
}: {
  onJoined: (slug: string) => void;
}) {
  const [slug, setSlug] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = slugParamSchema.safeParse(slug);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the room slug");
      return;
    }

    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/room/${parsed.data}/join`, { method: "POST" });
      onJoined(parsed.data);
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 404) {
        setError("No room exists with that slug.");
      } else {
        setError(
          caught instanceof ApiClientError
            ? caught.message
            : "Could not join the room.",
        );
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-zinc-900"
    >
      <h2 className="font-semibold">Join with a slug</h2>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
        Anyone signed in with the slug can join.
      </p>

      <div className="mt-4 space-y-3">
        <Field
          label="Room slug"
          placeholder="team-retro"
          value={slug}
          autoComplete="off"
          error={error ?? undefined}
          onChange={(event) => setSlug(event.target.value)}
        />
      </div>

      <Button type="submit" size="sm" className="mt-4" disabled={pending}>
        {pending ? "Joining…" : "Join room"}
      </Button>
    </form>
  );
}
