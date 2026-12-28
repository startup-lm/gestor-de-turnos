import { supabaseClient } from "../supabase/supabaseClient";

import { getBaseUrl } from "@/utils/getBaseUrl";
const BASE = getBaseUrl();

/** Crea la cuenta de acceso de un profesional (solo admin, vía servidor). Devuelve el mensaje de error o null. */
export const createStaffAccount = async (email: string, password: string): Promise<string | null> => {
  const res = await fetch(`${BASE}/api/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (res.ok) return null;
  const body = await res.json().catch(() => null);
  return body?.error ?? "Error al registrar la cuenta de usuario.";
};

export async function resetPassword(email: string) {
  const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/recuperar-contrasena`,
  });
  return error;
}

export const updatePassword = async (newPassword: string) => {
  const { data, error } = await supabaseClient.auth.updateUser({ password: newPassword, });
  if (!data || error) return false;
  return true;
};

/** Canjea el token del correo. "invalid": el enlace no sirve; "error": se puede reintentar. */
export const verifyRecoveryToken = async (
  tokenHash: string
): Promise<{ status: "ok"; userId: string } | { status: "invalid" | "error" }> => {
  try {
    const { data, error } = await supabaseClient.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
    if (error) {
      const status = error.status ?? 0;
      const rejected = status >= 400 && status < 500 && status !== 429;
      return { status: rejected ? "invalid" : "error" };
    }
    return data.user ? { status: "ok", userId: data.user.id } : { status: "error" };
  } catch {
    return { status: "error" };
  }
};

export const changeRecoveredPassword = async (
  newPassword: string
): Promise<"ok" | "same-password" | "weak-password" | "error"> => {
  try {
    const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
    if (!error) return "ok";
    if (error.code === "same_password") return "same-password";
    if (error.code === "weak_password") return "weak-password";
    return "error";
  } catch {
    return "error";
  }
};

/** Cierra todas las sesiones de la cuenta. No lanza: la contraseña ya quedó cambiada. */
export const endRecoverySession = async (): Promise<void> => {
  try {
    await supabaseClient.auth.signOut();
  } catch {
    // Sin conexión no hay nada más para hacer.
  }
};

export async function deleteAuthUser(email: string): Promise<boolean> {
  const res = await fetch(`${BASE}/api/auth`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) return false;
  const { success } = await res.json();
  return success;
};

export const isBarberAuthenticated = async (email: string): Promise<boolean> => {
  const res = await fetch(`${BASE}/api/auth?email=${encodeURIComponent(email)}`, {
    method: "GET",
  });
  return res.ok;
};