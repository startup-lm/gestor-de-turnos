"use client";

import React, { useEffect, useRef } from "react";
import { ArrowLeft } from "lucide-react";

interface Props {
  onBack: () => void;
  children: React.ReactNode;
}

/** Vista en pantalla del panel de reserva o detalle cuando no hay lugar para la columna lateral */
export default function TurnoInlineView({ onBack, children }: Readonly<Props>) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <div
      ref={ref}
      data-testid="turno-view"
      className="w-full space-y-3 scroll-mt-[calc(var(--navbar-height,105px)+1rem)]"
    >
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 min-h-11 px-4 rounded-xl border border-[var(--foreground)]/10 bg-[var(--foreground)]/5 hover:bg-[var(--foreground)]/10 text-sm font-bold text-[var(--foreground)] active:scale-95 transition-all"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Volver</span>
      </button>
      {children}
    </div>
  );
}
