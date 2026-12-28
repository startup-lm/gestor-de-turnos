import { describe, it, expect, vi, beforeEach } from "vitest";

const sentry = vi.hoisted(() => ({ hrefAtInit: [] as string[] }));

vi.mock("@sentry/nextjs", () => ({
  init: vi.fn(() => {
    sentry.hrefAtInit.push(window.location.href);
  }),
  captureRouterTransitionStart: vi.fn(),
}));

const setURL = (url: string) =>
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(url);

describe("instrumentation-client", () => {
  beforeEach(() => {
    vi.resetModules();
    sentry.hrefAtInit.length = 0;
  });

  it("saca el token de la barra antes de que arranque Sentry", async () => {
    setURL("https://local.example/recuperar-contrasena#token_hash=abc&type=recovery");

    await import("@/instrumentation-client");

    expect(sentry.hrefAtInit).toEqual(["https://local.example/recuperar-contrasena#error=invalid_link"]);
    const { captureRecoveryToken } = await import("@/lib/auth/recoveryLink");
    expect(captureRecoveryToken()).toBe("abc");
  });
});
