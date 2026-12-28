import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  resetPassword,
  verifyRecoveryToken,
  changeRecoveredPassword,
  endRecoverySession,
} from "@/lib/repository/auth";

const { resetPasswordForEmail, verifyOtp, updateUser, signOut } = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(),
  verifyOtp: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/lib/supabase/supabaseClient", () => ({
  supabaseClient: { auth: { resetPasswordForEmail, verifyOtp, updateUser, signOut } },
}));

describe("resetPassword", () => {
  beforeEach(() => {
    resetPasswordForEmail.mockReset().mockResolvedValue({ error: null });
    (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(
      "https://local.example/olvide-contrasena?desde=login"
    );
  });

  it("manda el link a la pantalla de recuperación del sitio donde está el usuario", async () => {
    const result = await resetPassword("persona@example.com");

    expect(resetPasswordForEmail).toHaveBeenCalledWith("persona@example.com", {
      redirectTo: "https://local.example/recuperar-contrasena",
    });
    expect(result).toBeNull();
  });

  it("devuelve el error de Supabase", async () => {
    const error = { message: "rate limit" };
    resetPasswordForEmail.mockResolvedValue({ error });

    expect(await resetPassword("persona@example.com")).toBe(error);
  });
});

describe("verifyRecoveryToken", () => {
  beforeEach(() => {
    verifyOtp.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
  });

  it("canjea el token de recuperación y devuelve el usuario", async () => {
    expect(await verifyRecoveryToken("abc")).toEqual({ status: "ok", userId: "user-1" });
    expect(verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "abc" });
  });

  it.each([400, 403, 499])("un error %i es un enlace inválido", async (status) => {
    verifyOtp.mockResolvedValue({ data: { user: null }, error: { status } });

    expect(await verifyRecoveryToken("abc")).toEqual({ status: "invalid" });
  });

  it.each([
    ["429", { status: 429 }],
    ["500", { status: 500 }],
    ["status 0", { status: 0 }],
    ["sin status", { message: "fetch failed" }],
  ])("un error %s permite reintentar", async (_caso, error) => {
    verifyOtp.mockResolvedValue({ data: { user: null }, error });

    expect(await verifyRecoveryToken("abc")).toEqual({ status: "error" });
  });

  it("sin usuario es un error", async () => {
    verifyOtp.mockResolvedValue({ data: { user: null }, error: null });

    expect(await verifyRecoveryToken("abc")).toEqual({ status: "error" });
  });

  it("si la llamada lanza es un error", async () => {
    verifyOtp.mockRejectedValue(new Error("network"));

    expect(await verifyRecoveryToken("abc")).toEqual({ status: "error" });
  });
});

describe("changeRecoveredPassword", () => {
  beforeEach(() => {
    updateUser.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
  });

  it("cambia la contraseña", async () => {
    expect(await changeRecoveredPassword("clave-nueva")).toBe("ok");
    expect(updateUser).toHaveBeenCalledWith({ password: "clave-nueva" });
  });

  it.each([
    ["same_password", "same-password"],
    ["weak_password", "weak-password"],
    ["unexpected_failure", "error"],
  ])("el código %s da %s", async (code, expected) => {
    updateUser.mockResolvedValue({ data: { user: null }, error: { code } });

    expect(await changeRecoveredPassword("clave-nueva")).toBe(expected);
  });

  it("si la llamada lanza devuelve error", async () => {
    updateUser.mockRejectedValue(new Error("network"));

    expect(await changeRecoveredPassword("clave-nueva")).toBe("error");
  });
});

describe("endRecoverySession", () => {
  beforeEach(() => {
    signOut.mockReset().mockResolvedValue({ error: null });
  });

  it("cierra todas las sesiones de la cuenta", async () => {
    await endRecoverySession();

    expect(signOut).toHaveBeenCalledTimes(1);
    // Sin opciones, Supabase usa el alcance global
    expect(signOut.mock.calls[0][0]?.scope ?? "global").toBe("global");
  });

  it("no lanza si el cierre devuelve error", async () => {
    signOut.mockResolvedValue({ error: { status: 500 } });

    await expect(endRecoverySession()).resolves.toBeUndefined();
  });

  it("no lanza si el cierre falla", async () => {
    signOut.mockRejectedValue(new Error("network"));

    await expect(endRecoverySession()).resolves.toBeUndefined();
  });
});
