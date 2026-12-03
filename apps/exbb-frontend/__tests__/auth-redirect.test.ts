import { describe, expect, it } from "vitest";
import { getAuthRedirect, sanitizeNextPath } from "@/lib/auth-redirect";

describe("getAuthRedirect", () => {
  it("redirects signed-out users from /dashboard to /signin with next", () => {
    expect(getAuthRedirect("/dashboard", false)).toBe(
      "/signin?next=%2Fdashboard",
    );
  });

  it("redirects signed-out users from /canvas/demo-room preserving query string", () => {
    expect(getAuthRedirect("/canvas/demo-room", false, "?invite=1")).toBe(
      "/signin?next=%2Fcanvas%2Fdemo-room%3Finvite%3D1",
    );
  });

  it("allows signed-in users on protected routes", () => {
    expect(getAuthRedirect("/dashboard", true)).toBeNull();
    expect(getAuthRedirect("/canvas/demo-room", true)).toBeNull();
  });

  it("redirects signed-in users away from /signin and /signup to /dashboard", () => {
    expect(getAuthRedirect("/signin", true)).toBe("/dashboard");
    expect(getAuthRedirect("/signup", true)).toBe("/dashboard");
  });

  it("allows signed-out users on /signin, /signup, and /", () => {
    expect(getAuthRedirect("/signin", false)).toBeNull();
    expect(getAuthRedirect("/signup", false)).toBeNull();
    expect(getAuthRedirect("/", false)).toBeNull();
    expect(getAuthRedirect("/", true)).toBeNull();
  });
});

describe("sanitizeNextPath", () => {
  it("allows safe relative paths and rejects external or protocol-relative URLs", () => {
    expect(sanitizeNextPath("/canvas/demo-room")).toBe("/canvas/demo-room");
    expect(sanitizeNextPath(null)).toBe("/dashboard");
    expect(sanitizeNextPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath("//evil.com")).toBe("/dashboard");
  });
});
