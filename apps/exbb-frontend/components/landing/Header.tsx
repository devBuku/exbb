"use client";

import Logo from "@repo/ui/logo";
import Link from "next/link";
import { useSession } from "@/components/SessionProvider";

const navLinks = [
  { label: "Features", href: "#features" },
  { label: "Preview", href: "#preview" },
];

export function Header() {
  const { status } = useSession();
  const isSignedIn = status === "authenticated";

  return (
    <header className="sticky top-0 z-20 border-b border-black/5 bg-[#faf9f7]/80 backdrop-blur-xl dark:border-white/10 dark:bg-[#0b0b0d]/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-8 text-sm text-zinc-600 md:flex dark:text-zinc-400">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-zinc-900 dark:hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {isSignedIn ? (
            <Link
              href="/dashboard"
              className="rounded-full bg-indigo-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-600"
            >
              Open dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/signin"
                className="rounded-full px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900 sm:px-4 dark:text-zinc-400 dark:hover:text-white"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
