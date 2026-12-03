import { Avatar } from "@repo/ui/avatar";
import { ArrowRight, Circle, Eraser, Hand, Pencil, Square } from "lucide-react";

const previewTools = [
  { label: "Move", Icon: Hand, active: false },
  { label: "Rectangle", Icon: Square, active: true },
  { label: "Ellipse", Icon: Circle, active: false },
  { label: "Arrow", Icon: ArrowRight, active: false },
  { label: "Pencil", Icon: Pencil, active: false },
  { label: "Eraser", Icon: Eraser, active: false },
];

export function BoardPreview() {
  return (
    <section
      id="preview"
      aria-hidden="true"
      className="mx-auto max-w-4xl scroll-mt-24 px-6 pb-20"
    >
      <div className="overflow-hidden rounded-3xl border border-black/10 bg-white shadow-2xl shadow-zinc-900/10 dark:border-white/10 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-black/5 px-4 py-3 dark:border-white/5">
          <div className="flex items-center gap-3">
            <div className="flex gap-1.5">
              <span className="size-2.5 rounded-full bg-red-400" />
              <span className="size-2.5 rounded-full bg-amber-400" />
              <span className="size-2.5 rounded-full bg-emerald-400" />
            </div>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              sprint-planning
            </span>
          </div>
          <div className="flex -space-x-1.5">
            <Avatar name="Maya" size="sm" />
            <Avatar name="Dev" size="sm" />
          </div>
        </div>

        <div className="relative h-80 overflow-hidden bg-[#fbfaf8] bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-[size:22px_22px] dark:bg-[#101013] dark:bg-[radial-gradient(#3f3f46_1px,transparent_1px)]">
          <svg
            viewBox="0 0 800 400"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 h-full w-full"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect
              x="110"
              y="90"
              width="220"
              height="125"
              rx="14"
              stroke="#6366f1"
              strokeWidth="3"
            />
            <ellipse
              cx="560"
              cy="145"
              rx="90"
              ry="58"
              stroke="#f59e0b"
              strokeWidth="3"
            />
            <path
              d="M355 152h115m-18-18 20 18-20 18"
              stroke="#3f3f46"
              strokeWidth="3"
              className="dark:stroke-zinc-400"
            />
            <path
              d="M110 275c45-30 90 25 135-5s85 20 130-8"
              stroke="#10b981"
              strokeWidth="3"
            />
          </svg>

          <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-black/10 bg-white p-1.5 shadow-lg dark:border-white/10 dark:bg-zinc-900">
            {previewTools.map(({ label, Icon, active }) => (
              <span
                key={label}
                className={`grid size-8 place-items-center rounded-lg ${
                  active
                    ? "bg-indigo-500 text-white"
                    : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                <Icon className="size-4" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
