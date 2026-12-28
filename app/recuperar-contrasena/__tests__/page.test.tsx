import { StrictMode } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import ResetPasswordPage from "@/app/recuperar-contrasena/page";
import { clearRecoveryToken } from "@/lib/auth/recoveryLink";
import { toast } from "@/lib/store/useToastStore";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  verifyOtp: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}));
const router = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  prefetch: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/lib/supabase/supabaseClient", () => ({ supabaseClient: { auth } }));
vi.mock("@/lib/store/useToastStore", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/recuperar-contrasena" }));

const PAGE = "https://local.example/recuperar-contrasena";
const TOKEN_LINK = `${PAGE}#token_hash=abc&type=recovery`;
const MARKED_PAGE = `${PAGE}#error=invalid_link`;
const GENERIC_ERROR = "No pudimos cambiar la contraseña. Intentá de nuevo en unos minutos.";

const setURL = (url: string) =>
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(url);

/** Usuario de la sesión abierta en el navegador (null: sin sesión). */
let sessionUser: string | null;

const verified = async () => {
  sessionUser = "user-1";
  return { data: { user: { id: "user-1" } }, error: null };
};
const updated = { data: { user: { id: "user-1" } }, error: null };
const failed = (error: Record<string, unknown>) => ({ data: { user: null }, error });

beforeEach(() => {
  vi.clearAllMocks();
  clearRecoveryToken();
  sessionUser = null;
  auth.getSession.mockReset().mockImplementation(async () => ({
    data: { session: sessionUser ? { user: { id: sessionUser } } : null },
    error: null,
  }));
  auth.verifyOtp.mockReset().mockImplementation(verified);
  auth.updateUser.mockReset().mockResolvedValue(updated);
  auth.signOut.mockReset().mockResolvedValue({ error: null });
  setURL(PAGE);
});

const byId = (id: string) => document.getElementById(id) as HTMLInputElement;
const submitButton = () => screen.getByRole("button", { name: "Restablecer contraseña" });
const findForm = () => screen.findByRole("button", { name: "Restablecer contraseña" });

function fill(password: string) {
  fireEvent.change(byId("reset-new-password"), { target: { value: password } });
  fireEvent.change(byId("reset-confirm-password"), { target: { value: password } });
}

async function send(password = "clave-nueva") {
  fill(password);
  await waitFor(() => expect(submitButton()).toBeEnabled());
  fireEvent.click(submitButton());
}

const expectSuccess = async () => {
  expect(await screen.findByText("¡Contraseña modificada!")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/");
};

async function expectInvalidLink() {
  expect(await screen.findByRole("heading", { level: 1, name: "El enlace no sirve" })).toBeInTheDocument();
  expect(
    screen.getByText("Venció, ya se usó o está incompleto. Pedí uno nuevo y abrilo apenas te llegue.")
  ).toBeInTheDocument();
  const again = screen.getByRole("link", { name: "Pedir otro enlace" });
  expect(again).toHaveAttribute("href", "/olvide-contrasena");
  // Área táctil de 44 px como mínimo
  expect(again.className).toMatch(/(^|\s)(min-)?h-(11|12|14|16|\[(4[4-9]|[5-9]\d)px\])(\s|$)/);
  expect(byId("reset-new-password")).toBeNull();
  expect(screen.queryByRole("button", { name: "Restablecer contraseña" })).not.toBeInTheDocument();
}

const expectNoRedirect = () => {
  expect(router.replace).not.toHaveBeenCalled();
  expect(router.push).not.toHaveBeenCalled();
  expect(window.location.pathname).toBe("/recuperar-contrasena");
};

describe("recuperar-contrasena: enlace con token", () => {
  beforeEach(() => setURL(TOKEN_LINK));

  it("muestra el formulario sin canjear el token y lo saca de la barra", async () => {
    render(<ResetPasswordPage />);

    expect(await findForm()).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Cambiar contraseña" })).toBeInTheDocument();
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    expect(window.location.href).toBe(MARKED_PAGE);
    expectNoRedirect();
  });

  it("al enviar canjea el token, cambia la contraseña y cierra la sesión", async () => {
    render(<ResetPasswordPage />);
    await findForm();

    await send();

    await expectSuccess();
    expect(auth.verifyOtp).toHaveBeenCalledTimes(1);
    expect(auth.verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "abc" });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "clave-nueva" });
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    const order = [auth.verifyOtp, auth.updateUser, auth.signOut].map((m) => m.mock.invocationCallOrder[0]);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("muestra el éxito aunque falle el cierre de sesión", async () => {
    auth.signOut.mockRejectedValue(new Error("network"));
    render(<ResetPasswordPage />);
    await findForm();

    await send();

    await expectSuccess();
  });

  it("un token vencido o usado se explica y no toca la contraseña", async () => {
    auth.verifyOtp.mockResolvedValue(failed({ status: 403, code: "otp_expired" }));
    render(<ResetPasswordPage />);
    await findForm();

    await send();

    await expectInvalidLink();
    expect(auth.updateUser).not.toHaveBeenCalled();
    expectNoRedirect();
  });

  it.each([
    [
      "repetida",
      { code: "same_password", status: 422 },
      "La contraseña nueva tiene que ser distinta de la anterior.",
    ],
    ["débil", { code: "weak_password", status: 422 }, "Esa contraseña es muy débil. Probá con una más larga."],
    ["con otra falla", { status: 500 }, GENERIC_ERROR],
  ])("contraseña %s: avisa y el reintento no vuelve a canjear", async (_caso, error, message) => {
    auth.updateUser.mockResolvedValueOnce(failed(error));
    render(<ResetPasswordPage />);
    await findForm();

    await send("clave-primera");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(auth.signOut).not.toHaveBeenCalled();

    await send("clave-segunda");

    await expectSuccess();
    expect(auth.verifyOtp).toHaveBeenCalledTimes(1);
    expect(auth.updateUser).toHaveBeenLastCalledWith({ password: "clave-segunda" });
  });

  it("si falla la red al canjear, avisa y reintenta con el mismo token", async () => {
    auth.verifyOtp.mockResolvedValueOnce(failed({ status: 0 }));
    render(<ResetPasswordPage />);
    await findForm();

    await send();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(GENERIC_ERROR));
    expect(auth.updateUser).not.toHaveBeenCalled();

    await send();

    await expectSuccess();
    expect(auth.verifyOtp).toHaveBeenCalledTimes(2);
    expect(auth.verifyOtp).toHaveBeenLastCalledWith({ type: "recovery", token_hash: "abc" });
  });

  it("con doble montaje conserva el token", async () => {
    render(
      <StrictMode>
        <ResetPasswordPage />
      </StrictMode>
    );
    await findForm();
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    expect(window.location.href).toBe(MARKED_PAGE);

    await send();

    await expectSuccess();
    expect(auth.verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "abc" });
  });

  it("dos envíos seguidos hacen un solo canje y un solo cambio", async () => {
    let finish!: () => void;
    auth.verifyOtp.mockImplementation(
      () =>
        new Promise((done) => {
          finish = () => done(verified());
        })
    );
    render(<ResetPasswordPage />);
    await findForm();
    fill("clave-nueva");
    const form = submitButton().closest("form") as HTMLFormElement;

    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(submitButton()).toBeDisabled();
    expect(auth.verifyOtp).toHaveBeenCalledTimes(1);

    await act(async () => finish());

    await expectSuccess();
    expect(auth.verifyOtp).toHaveBeenCalledTimes(1);
    expect(auth.updateUser).toHaveBeenCalledTimes(1);
  });

  it("al recargar con otra sesión abierta no muestra el formulario", async () => {
    sessionUser = "user-2";
    const first = render(<ResetPasswordPage />);
    await findForm();

    // Recarga: se pierde la memoria y queda la URL que hay en la barra
    first.unmount();
    clearRecoveryToken();
    render(<ResetPasswordPage />);

    await expectInvalidLink();
    expect(auth.updateUser).not.toHaveBeenCalled();
    expectNoRedirect();
  });

  it.each([
    ["de otro usuario", "user-2"],
    ["cerrada", null],
  ])("con la sesión %s antes de reintentar no cambia ninguna contraseña", async (_caso, other) => {
    auth.updateUser.mockResolvedValueOnce(failed({ code: "same_password", status: 422 }));
    render(<ResetPasswordPage />);
    await findForm();
    await send("clave-primera");
    await waitFor(() => expect(toast.error).toHaveBeenCalled());

    sessionUser = other;
    await send("clave-segunda");

    await expectInvalidLink();
    expect(auth.updateUser).toHaveBeenCalledTimes(1);
  });
});

describe("recuperar-contrasena: enlace inválido", () => {
  it("sin token ni sesión", async () => {
    render(<ResetPasswordPage />);

    await expectInvalidLink();
    expectNoRedirect();
  });

  it("si no se puede leer la sesión", async () => {
    auth.getSession.mockRejectedValue(new Error("network"));
    render(<ResetPasswordPage />);

    await expectInvalidLink();
    expectNoRedirect();
  });

  it.each([
    "#error=access_denied&error_code=otp_expired",
    "?error_description=expired",
    "?code=abc",
    "#token_hash=abc",
    "#type=recovery",
    "#token_hash=abc&amp;type=recovery",
  ])("con %s, aunque haya otra sesión abierta", async (suffix) => {
    sessionUser = "user-2";
    setURL(`${PAGE}${suffix}`);
    render(<ResetPasswordPage />);

    await expectInvalidLink();
    expect(auth.updateUser).not.toHaveBeenCalled();
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    expectNoRedirect();
  });
});

describe("recuperar-contrasena: con sesión (plantilla anterior)", () => {
  beforeEach(() => {
    sessionUser = "user-1";
  });

  it("permite cambiar la contraseña y cierra la sesión", async () => {
    render(<ResetPasswordPage />);
    await findForm();

    await send();

    await expectSuccess();
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "clave-nueva" });
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });

  it("si la sesión pasa a ser de otro usuario no cambia ninguna contraseña", async () => {
    render(<ResetPasswordPage />);
    await findForm();

    sessionUser = "user-2";
    await send();

    await expectInvalidLink();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
});
