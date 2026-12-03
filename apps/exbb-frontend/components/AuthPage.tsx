"use client";

import { Button } from "@repo/ui/button";
import Field from "@repo/ui/input";
import Logo from "@repo/ui/logo";
import { signInSchema, signUpSchema } from "@repo/validation/auth";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiFetch, ApiClientError } from "@/lib/api";
import { sanitizeNextPath } from "@/lib/auth-redirect";
import { BrandPanel } from "./BrandPanel";
import { useSession, type SessionUser } from "./SessionProvider";

type FieldErrors = {
  email?: string;
  username?: string;
  password?: string;
};

export function AuthPage({ isSignin }: { isSignin: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useSession();

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setServerError("");

    const raw = isSignin ? { email, password } : { email, username, password };
    const parsed = isSignin
      ? signInSchema.safeParse(raw)
      : signUpSchema.safeParse(raw);

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (
          (key === "email" || key === "username" || key === "password") &&
          !nextErrors[key]
        ) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    const path = isSignin ? "signin" : "signup";
    setPending(true);

    try {
      const data = await apiFetch<{ user: SessionUser }>(`/api/auth/${path}`, {
        method: "POST",
        body: parsed.data,
        redirectOn401: false,
      });

      setUser(data.user);
      const nextPath = sanitizeNextPath(searchParams.get("next"));
      router.replace(nextPath);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError("Could not reach the server");
      }
    } finally {
      setPending(false);
    }
  }

  const title = isSignin ? "Welcome back" : "Create your account";
  const subtitle = isSignin
    ? "Sign in to pick up where your ideas left off."
    : "Start with a blank canvas and see where it goes.";

  return (
    <main className="grid min-h-screen bg-[#faf9f7] text-zinc-900 lg:grid-cols-2 dark:bg-[#0b0b0d] dark:text-zinc-100">
      <section className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="w-fit">
          <Logo />
        </Link>

        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-sm">
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-2 text-zinc-500 dark:text-zinc-400">{subtitle}</p>

            <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
              <Field
                label="Email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                error={fieldErrors.email}
                onChange={(event) => setEmail(event.target.value)}
              />
              {!isSignin && (
                <Field
                  label="Username"
                  type="text"
                  placeholder="Your name"
                  autoComplete="username"
                  value={username}
                  error={fieldErrors.username}
                  onChange={(event) => setUsername(event.target.value)}
                />
              )}
              <Field
                label="Password"
                type="password"
                placeholder="••••••••"
                autoComplete={isSignin ? "current-password" : "new-password"}
                value={password}
                error={fieldErrors.password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {!isSignin && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Use 8+ characters with an uppercase letter, a lowercase
                  letter, and a number.
                </p>
              )}

              <Button type="submit" disabled={pending} className="w-full">
                {pending
                  ? isSignin
                    ? "Signing in..."
                    : "Creating account..."
                  : isSignin
                    ? "Sign in"
                    : "Sign up"}
              </Button>

              {serverError && (
                <p
                  role="alert"
                  className="text-sm text-red-600 dark:text-red-400"
                >
                  {serverError}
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
