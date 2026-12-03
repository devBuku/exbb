import type { RoomSocketStatus } from "@/hooks/useRoomSocket";

const labelByStatus: Record<RoomSocketStatus, string> = {
  connecting: "Connecting…",
  open: "Connected",
  reconnecting: "Reconnecting…",
  closed: "Offline",
  unauthorized: "Signed out",
};

const colorByStatus: Record<RoomSocketStatus, string> = {
  connecting: "bg-amber-500",
  open: "bg-emerald-500",
  reconnecting: "bg-amber-500",
  closed: "bg-red-500",
  unauthorized: "bg-red-500",
};

export default function StatusBadge({ status }: { status: RoomSocketStatus }) {
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300"
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${colorByStatus[status]}`}
      />
      {labelByStatus[status]}
    </span>
  );
}
