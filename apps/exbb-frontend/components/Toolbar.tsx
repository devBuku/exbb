"use client";

import {
  ArrowRight,
  Circle,
  Eraser,
  Hand,
  Pencil,
  Redo2,
  Square,
  Undo2,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Tool } from "@/draw/engine";

export const STROKE_COLORS = [
  "#6366f1",
  "#f59e0b",
  "#10b981",
  "#ec4899",
  "#8b5cf6",
  "#3f3f46",
];

export const STROKE_WIDTHS = [2, 3, 6];

const tools: Array<{
  id: Tool;
  label: string;
  shortcut: string;
  Icon: typeof Square;
}> = [
  { id: "move", label: "Move", shortcut: "V", Icon: Hand },
  { id: "rect", label: "Rectangle", shortcut: "R", Icon: Square },
  { id: "ellipse", label: "Ellipse", shortcut: "O", Icon: Circle },
  { id: "arrow", label: "Arrow", shortcut: "A", Icon: ArrowRight },
  { id: "freehand", label: "Pencil", shortcut: "P", Icon: Pencil },
  { id: "eraser", label: "Eraser", shortcut: "E", Icon: Eraser },
];

const buttonClass =
  "grid size-8 shrink-0 place-items-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-40";

function IconButton({
  label,
  pressed,
  disabled,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const active = pressed
    ? "bg-indigo-500 text-white"
    : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800";

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`${buttonClass} ${active}`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return (
    <span
      aria-hidden="true"
      className="mx-1 h-6 w-px shrink-0 bg-black/10 dark:bg-white/10"
    />
  );
}

export default function Toolbar({
  tool,
  stroke,
  strokeWidth,
  canUndo,
  canRedo,
  onToolChange,
  onStrokeChange,
  onStrokeWidthChange,
  onUndo,
  onRedo,
}: {
  tool: Tool;
  stroke: string;
  strokeWidth: number;
  canUndo: boolean;
  canRedo: boolean;
  onToolChange: (tool: Tool) => void;
  onStrokeChange: (stroke: string) => void;
  onStrokeWidthChange: (width: number) => void;
  onUndo: () => void;
  onRedo: () => void;
}) {
  return (
    <div
      role="toolbar"
      aria-label="Drawing tools"
      className="pointer-events-auto absolute bottom-4 left-1/2 w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 overflow-x-auto rounded-xl border border-black/10 bg-white p-1.5 shadow-lg dark:border-white/10 dark:bg-zinc-900"
    >
      <div className="flex items-center gap-1">
        {tools.map(({ id, label, shortcut, Icon }) => (
          <IconButton
            key={id}
            label={`${label} (${shortcut})`}
            pressed={tool === id}
            onClick={() => onToolChange(id)}
          >
            <Icon className="size-4" />
          </IconButton>
        ))}

        <Divider />

        {STROKE_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Stroke colour ${color}`}
            aria-pressed={stroke === color}
            title={`Stroke colour ${color}`}
            onClick={() => onStrokeChange(color)}
            className={`size-6 shrink-0 rounded-full border border-black/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:border-white/20 ${
              stroke === color
                ? "ring-2 ring-indigo-500 ring-offset-2 ring-offset-white dark:ring-offset-zinc-900"
                : ""
            }`}
            style={{ backgroundColor: color }}
          />
        ))}

        <Divider />

        {STROKE_WIDTHS.map((width) => (
          <IconButton
            key={width}
            label={`Stroke width ${width}`}
            pressed={strokeWidth === width}
            onClick={() => onStrokeWidthChange(width)}
          >
            <span
              aria-hidden="true"
              className="rounded-full bg-current"
              style={{ width: width + 4, height: width + 4 }}
            />
          </IconButton>
        ))}

        <Divider />

        <IconButton label="Undo (Ctrl+Z)" disabled={!canUndo} onClick={onUndo}>
          <Undo2 className="size-4" />
        </IconButton>
        <IconButton
          label="Redo (Ctrl+Shift+Z)"
          disabled={!canRedo}
          onClick={onRedo}
        >
          <Redo2 className="size-4" />
        </IconButton>
      </div>
    </div>
  );
}
