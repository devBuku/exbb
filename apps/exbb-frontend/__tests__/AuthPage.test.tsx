import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthPage } from "@/components/AuthPage";
import { SessionProvider } from "@/components/SessionProvider";

const replaceMock = vi.fn();
let mockNextParam: string | null = null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: replaceMock,
    push: vi.fn(),
  }),
  useSearchParams: () => ({
    get: (key: string) => (key === "next" ? mockNextParam : null),
  }),
  usePathname: () => "/signin",
}));

function renderAuth(isSignin: boolean) {
  return render(
    <SessionProvider>
      <AuthPage isSignin={isSignin} />
    </SessionProvider>,
  );
}

beforeEach(() => {
  replaceMock.mockReset();
  mockNextParam = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/auth/me")) {
        return new Response(JSON.stringify({ message: "Unauthorized!" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ message: "Not mocked" }), {
        status: 500,
      });
    }),
  );
});

describe("AuthPage", () => {
  it("shows validation errors on invalid signup input without calling the server", async () => {
    renderAuth(false);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "invalid-email" },
    });
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "a" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "weak" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));

    const alerts = await screen.findAllByRole("alert");
    expect(alerts.length).toBeGreaterThanOrEqual(3);
    const fetchMock = vi.mocked(fetch);
    const authCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/api/auth/signup"),
    );
    expect(authCalls).toHaveLength(0);
  });

  it("disables submit while pending and redirects to /dashboard on sign-in success", async () => {
    let resolveSignin: (value: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/auth/me")) {
          return Promise.resolve(
            new Response(JSON.stringify({ message: "Unauthorized!" }), {
              status: 401,
            }),
          );
        }
        return new Promise<Response>((resolve) => {
          resolveSignin = resolve;
        });
      }),
    );

    renderAuth(true);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Password1" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    const pendingButton = await screen.findByRole("button", {
      name: "Signing in...",
    });
    expect(pendingButton).toBeDisabled();

    resolveSignin(
      new Response(
        JSON.stringify({
          user: { id: "u-1", email: "alice@example.com", username: "alice" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("redirects to the ?next= destination after sign-in", async () => {
    mockNextParam = "/canvas/sprint-1";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ message: "Unauthorized!" }), {
            status: 401,
          });
        }
        return new Response(
          JSON.stringify({
            user: { id: "u-1", email: "alice@example.com", username: "alice" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    renderAuth(true);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Password1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/canvas/sprint-1");
    });
  });

  it("shows the server error message when sign-in fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ message: "Unauthorized!" }), {
            status: 401,
          });
        }
        return new Response(
          JSON.stringify({ message: "Invalid email or password" }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    renderAuth(true);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alice@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Wrongpass1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password",
    );
    expect(replaceMock).not.toHaveBeenCalled();
  });
});
