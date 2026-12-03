import type { ComponentProps } from "react";

const baseInputClass =
  "w-full rounded-lg border bg-transparent px-4 py-2.5 text-base outline-none transition placeholder:text-zinc-400 focus:ring-2";

const normalInputClass =
  "border-zinc-300 focus:border-zinc-900 focus:ring-zinc-900/10 dark:border-zinc-700 dark:focus:border-white dark:focus:ring-white/10";

const errorInputClass =
  "border-red-500 focus:border-red-600 focus:ring-red-500/20 dark:border-red-400 dark:focus:border-red-400";

export default function Field({
  label,
  error,
  className = "",
  ...props
}: ComponentProps<"input"> & { label: string; error?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <input
        aria-invalid={error ? true : undefined}
        className={`${baseInputClass} ${error ? errorInputClass : normalInputClass} ${className}`.trim()}
        {...props}
      />
      {error && (
        <span
          role="alert"
          className="block text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </span>
      )}
    </label>
  );
}
