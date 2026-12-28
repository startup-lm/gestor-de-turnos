"use client";

import { useState, useEffect, useRef } from "react";
import { changeRecoveredPassword, endRecoverySession, verifyRecoveryToken } from "@/lib/repository/auth";
import { captureRecoveryToken, clearRecoveryToken, readRecoveryLink } from "@/lib/auth/recoveryLink";
import { supabaseClient } from "@/lib/supabase/supabaseClient";
import { ActionButton } from "@/components/buttons/ActionButton";
import InputPassword from "@/components/input/InputPassword";
import Link from "next/link";
import { Check, KeyRound } from "lucide-react";
import { LoginCardSkeleton } from "@/components/loading/Skeleton";
import { toast } from "@/lib/store/useToastStore";

const GENERIC_ERROR = "No pudimos cambiar la contraseña. Intentá de nuevo en unos minutos.";

const PASSWORD_ERRORS = {
  "same-password": "La contraseña nueva tiene que ser distinta de la anterior.",
  "weak-password": "Esa contraseña es muy débil. Probá con una más larga.",
  error: GENERIC_ERROR,
};

async function getSessionUserId(): Promise<string | null> {
  try {
    const { data } = await supabaseClient.auth.getSession();
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}

export default function ResetPasswordPage() {
  const [linkStatus, setLinkStatus] = useState<"checking" | "valid" | "invalid">("checking");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordChanged, setPasswordChanged] = useState(false);
  const isDisabled = !newPassword || newPassword.length < 6 || confirmPassword !== newPassword || passwordChanged;
  const [loading, setLoading] = useState(false);
  const tokenRef = useRef<string | null>(null);
  const userIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    const checkLink = async () => {
      // El token no se canjea acá: hay correos que abren los enlaces solos y lo gastarían.
      tokenRef.current = captureRecoveryToken();
      if (!tokenRef.current) {
        const userId = await getSessionUserId();
        if (!userId || readRecoveryLink(window.location.href).failed) {
          setLinkStatus("invalid");
          return;
        }
        userIdRef.current = userId;
      }
      setLinkStatus("valid");
    };
    checkLink();
  }, []);

  const changePassword = async () => {
    if (tokenRef.current) {
      const verification = await verifyRecoveryToken(tokenRef.current);
      if (verification.status === "ok") {
        userIdRef.current = verification.userId;
      } else if (verification.status === "error") {
        toast.error(GENERIC_ERROR);
        return;
      }
      clearRecoveryToken();
      tokenRef.current = null;
      if (verification.status === "invalid") {
        setLinkStatus("invalid");
        return;
      }
    }

    // Otra pestaña pudo cambiar la sesión: nunca tocar la contraseña de otra cuenta.
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId || sessionUserId !== userIdRef.current) {
      setLinkStatus("invalid");
      return;
    }

    const result = await changeRecoveredPassword(newPassword);
    if (result !== "ok") {
      toast.error(PASSWORD_ERRORS[result]);
      return;
    }
    await endRecoverySession();
    toast.success("¡Contraseña modificada con éxito!");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordChanged(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (newPassword.length < 6) {
      toast.error("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Las contraseñas no coinciden.");
      return;
    }
    submittingRef.current = true;
    setLoading(true);
    try {
      await changePassword();
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  if (linkStatus === "checking") {
    return <LoginCardSkeleton />;
  }

  return (
    <div className="py-8 md:py-12 px-4 md:px-8 w-full max-w-[1720px] mx-auto flex flex-col items-center text-center relative overflow-hidden">
      {/* Ambient Background Glows */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-[var(--accent)]/10 rounded-full blur-[120px] pointer-events-none z-0" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-500/5 rounded-full blur-[120px] pointer-events-none z-0" />

      <h1 className="text-3xl font-bold mb-5 relative z-10">
        {linkStatus === "invalid" ? "El enlace no sirve" : "Cambiar contraseña"}
      </h1>

      <div className="relative z-10 w-full max-w-md bg-[var(--surface-deep)]/85 backdrop-blur-xl border border-slate-800/80 rounded-3xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.6)] p-8 sm:p-10">
        {linkStatus === "invalid" ? (
          <div className="flex flex-col items-center text-center space-y-6">
            <p className="text-sm text-slate-400">
              Venció, ya se usó o está incompleto. Pedí uno nuevo y abrilo apenas te llegue.
            </p>
            <Link
              href="/olvide-contrasena"
              className="inline-flex items-center justify-center w-full min-h-[44px] py-3 px-4 rounded-xl font-semibold text-slate-950 bg-gradient-to-r from-[var(--accent)] to-[var(--accent-light)] hover:opacity-90 active:scale-[0.98] transition-all duration-200 shadow-lg shadow-[var(--accent)]/20"
            >
              Pedir otro enlace
            </Link>
          </div>
        ) : passwordChanged ? (
          <div className="flex flex-col items-center text-center space-y-6">
            <div className="w-16 h-16 bg-gradient-to-tr from-[var(--accent)] to-[var(--accent-light)] p-[2px] rounded-full shadow-[0_0_20px_rgba(223,186,115,0.3)] flex items-center justify-center animate-[scaleIn_0.3s_ease-out]">
              <div className="w-full h-full bg-slate-950 rounded-full flex items-center justify-center">
                <Check className="w-8 h-8 text-[var(--accent)]" />
              </div>
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-white">¡Contraseña modificada!</h2>
              <p className="text-sm text-slate-400">
                Tu contraseña ha sido restablecida con éxito. Ya puedes iniciar sesión con tu nueva contraseña.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center justify-center w-full py-3 px-4 rounded-xl font-semibold text-slate-950 bg-gradient-to-r from-[var(--accent)] to-[var(--accent-light)] hover:opacity-90 active:scale-[0.98] transition-all duration-200 shadow-lg shadow-[var(--accent)]/20"
            >
              Volver al inicio
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Decorative Security Banner / Icon */}
            <div className="flex flex-col items-center justify-center mb-6">
              <div className="w-16 h-16 bg-gradient-to-tr from-[var(--accent)] to-[var(--accent-light)] p-[2px] rounded-full shadow-lg shadow-[var(--accent)]/10 flex items-center justify-center">
                <div className="w-full h-full bg-slate-950 rounded-full flex items-center justify-center">
                  <KeyRound className="w-7 h-7 text-[var(--accent)] animate-pulse" />
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-4 text-center max-w-[280px]">
                Ingresá tu nueva clave a continuación. Aseguráte de usar al menos 6 caracteres.
              </p>
            </div>

            <InputPassword
              id="reset-new-password"
              label="Nueva contraseña"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="******"
              error={newPassword && newPassword.length < 6 ? "La contraseña debe tener al menos 6 caracteres." : undefined}
            />

            <InputPassword
              id="reset-confirm-password"
              label="Confirmar nueva contraseña"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="******"
              error={confirmPassword && confirmPassword !== newPassword ? "Las contraseñas no coinciden." : undefined}
            />

            <div className="flex justify-center mt-10">
              <div className="w-[240px]">
                <ActionButton
                  id="btn-reset-password-submit"
                  type="submit"
                  name="Restablecer contraseña"
                  Icon={KeyRound}
                  disabled={isDisabled || loading}
                  loading={loading}
                  className="w-full"
                />
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
