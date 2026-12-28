const RECOVERY_PATH = "/recuperar-contrasena";
const ERROR_PARAMS = ["error", "error_code", "error_description"];

/** Token pendiente de canjear. Vive solo en memoria, nunca en storage. */
let pendingToken: string | null = null;

/** Lee el enlace del correo de recuperación. El token solo se acepta en el fragmento. */
export function readRecoveryLink(href: string): { tokenHash: string | null; failed: boolean } {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return { tokenHash: null, failed: false };
  }

  const fragment = new URLSearchParams(url.hash.slice(1));
  const tokenHash = (fragment.get("type") === "recovery" && fragment.get("token_hash")) || null;
  const failed =
    ERROR_PARAMS.some((param) => url.searchParams.has(param) || fragment.has(param)) ||
    url.searchParams.has("code") ||
    (!tokenHash && (fragment.has("token_hash") || fragment.has("type")));

  return { tokenHash, failed };
}

/**
 * Guarda el token del enlace y lo saca de la barra de direcciones. Se puede llamar más de una vez.
 * La barra queda marcada como enlace inválido: al recargar se pierde el token en memoria
 * y la pantalla tiene que pedir un enlace nuevo, sin usar otra sesión abierta.
 */
export function captureRecoveryToken(): string | null {
  if (typeof window === "undefined") return null;

  const { pathname, hash, href } = window.location;
  if (pathname !== RECOVERY_PATH || !new URLSearchParams(hash.slice(1)).has("token_hash")) {
    return pendingToken;
  }

  const { tokenHash } = readRecoveryLink(href);
  if (tokenHash) pendingToken = tokenHash;
  window.history.replaceState(window.history.state, "", `${pathname}#error=invalid_link`);

  return pendingToken;
}

export function clearRecoveryToken(): void {
  pendingToken = null;
}
