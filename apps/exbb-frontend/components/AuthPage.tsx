"use client";

import Field from "@repo/ui/input";
import Logo from "@repo/ui/logo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { HTTP_BACKEND_URL } from "@/app/config";
import { BrandPanel } from "./BrandPanel";

const buttonClass =
  "w-full rounded-lg bg-zinc-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200";

export function AuthPage({ isSignin }: { isSignin: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const body = isSignin ? { email, password } : { email, username, password };
    const path = isSignin ? "signin" : "signup";

    try {
      const response = await fetch(`${HTTP_BACKEND_URL}/api/auth/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.message ?? "Something went wrong");
        return;
      }

      router.push("/");
    } catch {
      setError("Could not reach the server");
    }
  }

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

            <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
              <Field
                label="Email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              {!isSignin && (
                <Field
                  label="Username"
                  type="text"
                  placeholder="Your name"
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                />
              )}
              <Field
                label="Password"
                type="password"
                placeholder="••••••••"
                autoComplete={isSignin ? "current-password" : "new-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {!isSignin && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Use 8+ characters with an uppercase letter, a lowercase
                  letter, and a number.
                </p>
              )}

              <button type="submit" className={buttonClass}>
                {isSignin ? "Sign in" : "Sign up"}
              </button>

              {error && (
                <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}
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
