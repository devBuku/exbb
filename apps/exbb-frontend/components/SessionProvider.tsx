"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { apiFetch, ApiClientError } from "@/lib/api";

export interface SessionUser {
  id: string;
  email: string;
  username: string;
}

type SessionStatus = "loading" | "authenticated" | "unauthenticated";

interface SessionContextValue {
  user: SessionUser | null;
  status: SessionStatus;
  setUser: (user: SessionUser | null) => void;
  refresh: () => Promise<SessionUser | null>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUserState] = useState<SessionUser | null>(null);
  const [status, setStatus] = useState<SessionStatus>("loading");

  const setUser = useCallback((nextUser: SessionUser | null) => {
    setUserState(nextUser);
    setStatus(nextUser ? "authenticated" : "unauthenticated");
  }, []);

  const refresh = useCallback(async (): Promise<SessionUser | null> => {
    try {
      const data = await apiFetch<{ user: SessionUser }>("/api/auth/me", {
        redirectOn401: false,
      });
      setUser(data.user);
      return data.user;
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        setUser(null);
      } else {
        setStatus("unauthenticated");
      }
      return null;
    }
  }, [setUser]);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", {
        method: "POST",
        redirectOn401: false,
      });
    } finally {
      setUser(null);
      router.replace("/signin");
    }
  }, [router, setUser]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadSession() {
      try {
        const data = await apiFetch<{ user: SessionUser }>("/api/auth/me", {
          redirectOn401: false,
          signal: controller.signal,
        });
        if (!cancelled) {
          setUserState(data.user);
          setStatus("authenticated");
        }
      } catch {
        if (!cancelled && !controller.signal.aborted) {
          setUserState(null);
          setStatus("unauthenticated");
        }
      }
    }

    void loadSession();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  return (
    <SessionContext.Provider value={{ user, status, setUser, refresh, logout }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used inside SessionProvider");
  }
  return ctx;
}

export function ProtectedGuard({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      // Clear any stale cookie before redirecting to /signin.
      apiFetch("/api/auth/logout", {
        method: "POST",
        redirectOn401: false,
      }).catch(() => {});
      router.replace(`/signin?next=${encodeURIComponent(pathname)}`);
    }
  }, [pathname, router, status]);

  if (status !== "authenticated") {
    return (
      <div className="grid min-h-screen place-items-center bg-[#faf9f7] text-sm text-zinc-500 dark:bg-[#0b0b0d] dark:text-zinc-400">
        Checking your session...
      </div>
    );
  }

  return <>{children}</>;
}
