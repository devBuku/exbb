"use client";

import { Button } from "@repo/ui/button";
import Field from "@repo/ui/input";
import { createRoomSchema } from "@repo/validation/room";
import { useState, type FormEvent } from "react";
import { ApiClientError, apiFetch } from "@/lib/api";

export default function CreateRoomForm({
  onCreated,
  onCancel,
}: {
  onCreated: (slug: string) => void;
  onCancel: () => void;
}) {
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = createRoomSchema.safeParse({ slug, name });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the room slug");
      return;
    }

    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/room/create", {
        method: "POST",
        body: parsed.data,
      });
      onCreated(parsed.data.slug);
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 409) {
        setError("That slug is already taken.");
      } else {
        setError(
          caught instanceof ApiClientError
            ? caught.message
            : "Could not create the room.",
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
      <h2 className="font-semibold">New room</h2>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
        The slug becomes the invite link.
      </p>

      <div className="mt-4 space-y-3">
        <Field
          label="Slug"
          placeholder="team-retro"
          value={slug}
          autoComplete="off"
          error={error ?? undefined}
          onChange={(event) => setSlug(event.target.value)}
        />
        <Field
          label="Name (optional)"
          placeholder="Team retro"
          value={name}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      <div className="mt-4 flex items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Creating…" : "Create room"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          disabled={pending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
