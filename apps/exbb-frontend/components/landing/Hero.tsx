"use client";

import Link from "next/link";
import { useSession } from "@/components/SessionProvider";

export function Hero() {
  const { status } = useSession();
  const startHref = status === "authenticated" ? "/dashboard" : "/signup";

  return (
    <section className="relative mx-auto max-w-6xl px-6 pt-16 pb-12 text-center sm:pt-24">
      <div
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute top-0 left-1/2 size-[30rem] -translate-x-1/2 -translate-y-1/3 rounded-full bg-indigo-300/30 blur-3xl dark:bg-indigo-600/15" />
        <div className="absolute top-36 right-0 size-64 rounded-full bg-amber-200/40 blur-3xl dark:bg-amber-500/10" />
      </div>

      <h1 className="mx-auto max-w-3xl text-balance text-5xl font-semibold tracking-tight sm:text-6xl md:text-7xl">
        Ideas look better when they&apos;re{" "}
        <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-amber-500 bg-clip-text text-transparent">
          drawn
        </span>
        .
      </h1>

      <p className="mx-auto mt-6 max-w-xl text-pretty text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
        A collaborative whiteboard with shared rooms, crisp shapes, and an
        eraser that keeps every board saved.
      </p>

      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link
          href={startHref}
          className="w-full rounded-full bg-indigo-500 px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-600 sm:w-auto"
        >
          Start drawing
        </Link>
        <a
          href="#features"
          className="w-full rounded-full border border-black/10 bg-white/80 px-6 py-3 text-sm font-medium text-zinc-700 transition hover:bg-white sm:w-auto dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          See features
        </a>
      </div>
    </section>
  );
}
