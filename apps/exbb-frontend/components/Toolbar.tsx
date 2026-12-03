"use client";

import { Square } from "lucide-react";
import type { Tool } from "@/draw/engine";

const tools: Array<{
  id: Tool;
  label: string;
  shortcut: string;
  Icon: typeof Square;
}> = [{ id: "rect", label: "Rectangle", shortcut: "R", Icon: Square }];

export default function Toolbar({
  tool,
  onChange,
}: {
  tool: Tool;
  onChange: (tool: Tool) => void;
}) {
  return (
    <div className="pointer-events-auto absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-black/10 bg-white p-1.5 shadow-lg dark:border-white/10 dark:bg-zinc-900">
      {tools.map(({ id, label, shortcut, Icon }) => {
        const active = tool === id;
        return (
          <button
            key={id}
            type="button"
            aria-label={`${label} (${shortcut})`}
            aria-pressed={active}
            title={`${label} (${shortcut})`}
            onClick={() => onChange(id)}
            className={`grid size-8 place-items-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
              active
                ? "bg-indigo-500 text-white"
                : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            }`}
          >
            <Icon className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
