"use client";

import { Button } from "@repo/ui/button";
import Logo from "@repo/ui/logo";
import Link from "next/link";
import { ProtectedGuard, useSession } from "@/components/SessionProvider";

function DashboardShell() {
  const { user, logout } = useSession();

  return (
    <div className="min-h-screen bg-[#faf9f7] text-zinc-900 dark:bg-[#0b0b0d] dark:text-zinc-100">
      <header className="border-b border-black/10 bg-white/80 backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-sm text-zinc-600 dark:text-zinc-300">
              {user?.username}
            </span>
            <Button variant="secondary" size="sm" onClick={() => void logout()}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="rounded-3xl border border-black/10 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-zinc-900">
          <h1 className="text-2xl font-semibold tracking-tight">Your rooms</h1>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Room management is coming online next. You are signed in as{" "}
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {user?.email}
            </span>
            .
          </p>
        </div>
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedGuard>
      <DashboardShell />
    </ProtectedGuard>
  );
}
