"use client";

import type { RefObject } from "react";

export default function Canvas({
  containerRef,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Drawing board"
      className="absolute inset-0 overflow-hidden bg-[#fbfaf8] bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-[size:22px_22px] dark:bg-[#101013] dark:bg-[radial-gradient(#3f3f46_1px,transparent_1px)]"
    />
  );
}
