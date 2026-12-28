import { describe, it, expect, vi, beforeEach } from "vitest";
import { resetPassword } from "@/lib/repository/auth";

const resetPasswordForEmail = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/supabaseClient", () => ({
  supabaseClient: { auth: { resetPasswordForEmail } },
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
