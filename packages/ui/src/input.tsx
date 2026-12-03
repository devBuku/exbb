import type { ComponentProps } from "react";

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-4 py-2.5 text-base outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:focus:border-white dark:focus:ring-white/10";

export default function Field({
  label,
  ...props
}: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium">{label}</span>
      <input className={inputClass} {...props} />
    </label>
  );
}
