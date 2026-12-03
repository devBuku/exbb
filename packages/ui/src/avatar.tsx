const palette = [
  "bg-indigo-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-pink-500",
  "bg-violet-500",
];

function colorForName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return palette[Math.abs(hash) % palette.length] ?? "bg-indigo-500";
}

export function Avatar({
  name,
  size = "sm",
  className = "",
}: {
  name: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const initial = (name.trim().charAt(0) || "?").toUpperCase();
  const sizeClass = size === "sm" ? "size-7 text-xs" : "size-9 text-sm";

  return (
    <span
      title={name}
      aria-label={name}
      className={`grid place-items-center rounded-full font-semibold text-white ring-2 ring-white dark:ring-zinc-900 ${colorForName(name)} ${sizeClass} ${className}`.trim()}
    >
      {initial}
    </span>
  );
}
