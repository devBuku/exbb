export interface RoomSummary {
  id: number;
  slug: string;
  name: string | null;
  role: "OWNER" | "MEMBER";
  memberCount: number;
  shapeCount: number;
  updatedAt: string;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function RoomCard({
  room,
  pending,
  onOpen,
}: {
  room: RoomSummary;
  pending: boolean;
  onOpen: (slug: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(room.slug)}
      disabled={pending}
      className="group flex w-full flex-col rounded-2xl border border-black/10 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-60 dark:border-white/10 dark:bg-zinc-900"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{room.name ?? room.slug}</h2>
          <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
            /{room.slug}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-black/10 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:border-white/10 dark:text-zinc-300">
          {room.role === "OWNER" ? "Owner" : "Member"}
        </span>
      </div>

      <div className="mt-6 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
        <span>
          {room.memberCount} {room.memberCount === 1 ? "member" : "members"}
        </span>
        <span>
          {pending ? "Opening…" : `Updated ${formatDate(room.updatedAt)}`}
        </span>
      </div>
    </button>
  );
}
