import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readRecoveryLink, captureRecoveryToken, clearRecoveryToken } from "@/lib/auth/recoveryLink";

const PAGE = "https://local.example/recuperar-contrasena";

const setURL = (url: string) =>
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(url);

describe("readRecoveryLink", () => {
  it("lee el token del fragmento", () => {
    expect(readRecoveryLink(`${PAGE}#token_hash=abc&type=recovery`)).toEqual({ tokenHash: "abc", failed: false });
  });

  it("no acepta el token en la query", () => {
    expect(readRecoveryLink(`${PAGE}?token_hash=abc&type=recovery`).tokenHash).toBeNull();
  });

  it.each(["#token_hash=abc&type=signup", "#token_hash=&type=recovery"])("%s no sirve", (hash) => {
    expect(readRecoveryLink(`${PAGE}${hash}`)).toEqual({ tokenHash: null, failed: true });
  });

  it.each(["error=access_denied", "error_code=otp_expired", "error_description=expired"])(
    "marca como fallido %s en la query y en el fragmento",
    (param) => {
      expect(readRecoveryLink(`${PAGE}?${param}`)).toEqual({ tokenHash: null, failed: true });
      expect(readRecoveryLink(`${PAGE}#${param}`)).toEqual({ tokenHash: null, failed: true });
    }
  );

  it("marca como fallido un code sin canjear", () => {
    expect(readRecoveryLink(`${PAGE}?code=abc`)).toEqual({ tokenHash: null, failed: true });
  });

  it.each(["#token_hash=abc", "#type=recovery", "#token_hash=abc&amp;type=recovery"])(
    "marca como fallido el enlace cortado %s",
    (hash) => {
      expect(readRecoveryLink(`${PAGE}${hash}`)).toEqual({ tokenHash: null, failed: true });
    }
  );

  it.each([PAGE, "no es una url", ""])("sin nada que leer en '%s' no falla", (href) => {
    expect(readRecoveryLink(href)).toEqual({ tokenHash: null, failed: false });
  });
});

describe("captureRecoveryToken", () => {
  beforeEach(() => {
    clearRecoveryToken();
    window.history.replaceState(null, "");
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("devuelve el token y lo saca de la barra, sin guardarlo en storage", () => {
    setURL(`${PAGE}?desde=correo#token_hash=abc&type=recovery`);

    expect(captureRecoveryToken()).toBe("abc");

    expect(window.location.href).toBe(`${PAGE}#error=invalid_link`);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("conserva history.state", () => {
    setURL(`${PAGE}#token_hash=abc&type=recovery`);
    window.history.replaceState({ marca: "next" }, "");

    captureRecoveryToken();

    expect(window.history.state).toEqual({ marca: "next" });
    expect(window.location.hash).toBe("#error=invalid_link");
  });

  it("sigue devolviendo el token en llamadas posteriores", () => {
    setURL(`${PAGE}#token_hash=abc&type=recovery`);

    captureRecoveryToken();

    expect(captureRecoveryToken()).toBe("abc");
  });

  it("marca la URL sin perder el token en memoria", () => {
    setURL(`${PAGE}#token_hash=abc&type=recovery`);

    captureRecoveryToken();

    expect(readRecoveryLink(window.location.href).failed).toBe(true);
    expect(captureRecoveryToken()).toBe("abc");
  });

  it("no actúa en otra ruta", () => {
    const url = "https://local.example/login#token_hash=abc&type=recovery";
    setURL(url);

    expect(captureRecoveryToken()).toBeNull();
    expect(window.location.href).toBe(url);
  });

  it.each(["#token_hash=abc", "#token_hash=abc&amp;type=recovery", "#token_hash=abc&type=signup"])(
    "con %s no guarda el token y deja la barra marcada como enlace inválido",
    (hash) => {
      setURL(`${PAGE}${hash}`);

      expect(captureRecoveryToken()).toBeNull();

      expect(window.location.href).toBe(`${PAGE}#error=invalid_link`);
      expect(readRecoveryLink(window.location.href).failed).toBe(true);
    }
  );

  it("sin window devuelve null", () => {
    vi.stubGlobal("window", undefined);

    expect(captureRecoveryToken()).toBeNull();
  });

  it("clearRecoveryToken olvida el token", () => {
    setURL(`${PAGE}#token_hash=abc&type=recovery`);
    captureRecoveryToken();

    clearRecoveryToken();

    expect(captureRecoveryToken()).toBeNull();
  });
});
