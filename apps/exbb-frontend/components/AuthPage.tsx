"use client";

import Field from "@repo/ui/input";
import Logo from "@repo/ui/logo";
import Link from "next/link";

import { BrandPanel } from "./BrandPanel";

const buttonClass =
  "w-full rounded-lg bg-zinc-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200";

export function AuthPage({ isSignin }: { isSignin: boolean }) {
  const title = isSignin ? "Welcome back" : "Create your account";
  const subtitle = isSignin
    ? "Sign in to pick up where your ideas left off."
    : "Start with a blank canvas and see where it goes.";

  return (
    <main className="grid min-h-screen bg-white text-zinc-900 lg:grid-cols-2 dark:bg-zinc-950 dark:text-zinc-100">
      <section className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="w-fit">
          <Logo />
        </Link>

        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-sm">
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-2 text-zinc-500 dark:text-zinc-400">{subtitle}</p>

            <form
              className="mt-8 space-y-5"
              onSubmit={(event) => event.preventDefault()}
            >
              <Field
                label="Email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
              />
              <Field
                label="Password"
                type="password"
                placeholder="••••••••"
                autoComplete={isSignin ? "current-password" : "new-password"}
              />

              <button type="submit" className={buttonClass}>
                {isSignin ? "Sign in" : "Sign up"}
              </button>
            </form>

            <p className="mt-6 text-sm text-zinc-500 dark:text-zinc-400">
              {isSignin ? "New here?" : "Already have an account?"}{" "}
              <Link
                href={isSignin ? "/signup" : "/signin"}
                className="font-medium text-zinc-900 hover:underline dark:text-white"
              >
                {isSignin ? "Create an account" : "Sign in"}
              </Link>
            </p>
          </div>
        </div>

        <p className="text-xs text-zinc-400 dark:text-zinc-600">
          Simple, private, and yours to keep.
        </p>
      </section>

      <BrandPanel />
    </main>
  );
}
