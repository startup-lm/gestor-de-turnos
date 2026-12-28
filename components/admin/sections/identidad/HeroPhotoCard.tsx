"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Camera, ImageIcon, RotateCcw, Upload, X } from "lucide-react";
import { toast } from "@/lib/store/useToastStore";
import { IMAGE_ACCEPT_ATTR, IMAGE_LIMITS_TEXT, validateImageFile } from "@/lib/storage/policy";
import homeBg from "@/public/images/home.jpg";

interface Props {
  photoUrl: string | null;
  previewUrl: string | null;
  pending: { name: string; size: number } | null;
  onSelect: (file: File) => void;
  onCancel: () => void;
  onUseDefault: () => void;
}

const BUTTON_FOCUS = "focus-visible:ring-2 focus-visible:ring-[var(--accent)]";

export default function HeroPhotoCard({
  photoUrl,
  previewUrl,
  pending,
  onSelect,
  onCancel,
  onUseDefault,
}: Readonly<Props>) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectFile = (file: File | undefined) => {
    if (!file) return;
    const invalid = validateImageFile(file);
    if (invalid) {
      toast.error(invalid);
      return;
    }
    onSelect(file);
  };

  return (
    <div
      className={`bg-[var(--foreground)]/5 p-5 sm:p-6 rounded-2xl border transition-all duration-200 ${
        isDragging
          ? "border-[var(--accent)] bg-[var(--accent)]/5 scale-[1.005]"
          : "border-[var(--foreground)]/10"
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        selectFile(e.dataTransfer.files?.[0]);
      }}
    >
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2 text-[var(--accent)] font-bold text-sm tracking-wider">
          <ImageIcon className="w-4 h-4" />
          <span>Foto de portada</span>
        </div>
        <span className="text-[10px] font-medium tracking-wide px-2 py-0.5 rounded-full bg-[var(--foreground)]/10 text-slate-300 border border-[var(--foreground)]/10">
          Inicio
        </span>
      </div>
      <p className="text-xs text-slate-400 mb-4">
        Imagen de fondo de la página de inicio. Si no cargás ninguna, se usa la genérica.
      </p>

      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 p-4 rounded-xl bg-[var(--background)]/60 border border-[var(--foreground)]/10">
        <div
          onClick={() => inputRef.current?.click()}
          className="w-full sm:w-64 aspect-video rounded-xl overflow-hidden border border-[var(--foreground)]/20 bg-[var(--background)] shadow-lg flex-shrink-0 relative group cursor-pointer"
          title="Hacé click para cambiar la portada"
        >
          <Image
            src={previewUrl || photoUrl || homeBg}
            alt="Portada del inicio"
            fill
            sizes="(max-width:640px) 100vw, 256px"
            className="object-cover transition-transform group-hover:scale-105 duration-200"
          />
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[11px] font-medium gap-1">
            <Camera className="w-4 h-4 text-[var(--accent)]" />
            <span>Cambiar</span>
          </div>
        </div>

        <div className="flex-1 space-y-3 w-full min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg !bg-white/5 !text-slate-200 hover:!text-white !border !border-[var(--foreground)]/20 hover:!border-[var(--accent)]/50 transition-all cursor-pointer text-xs font-semibold ${BUTTON_FOCUS}`}
            >
              <Upload className="w-3.5 h-3.5 text-[var(--accent)]" />
              {pending ? "Cambiar archivo" : "Subir portada"}
            </button>

            {pending && (
              <button
                type="button"
                onClick={onCancel}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer ${BUTTON_FOCUS}`}
              >
                <X className="w-3.5 h-3.5" />
                Quitar archivo
              </button>
            )}

            {photoUrl && !pending && (
              <button
                type="button"
                onClick={onUseDefault}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer ${BUTTON_FOCUS}`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Usar la genérica
              </button>
            )}
          </div>

          {pending ? (
            <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2.5 py-1.5 rounded-lg flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse flex-shrink-0" />
              <span className="truncate max-w-[200px] font-medium">{pending.name}</span>
              <span className="text-slate-400 text-[10px]">({(pending.size / 1024).toFixed(0)} KB)</span>
            </div>
          ) : (
            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span className="w-1 h-1 rounded-full bg-[var(--accent)]" />
              Formato panorámico 16:9 recomendado
            </p>
          )}

          <p className="text-xs text-[var(--foreground)]/40">{IMAGE_LIMITS_TEXT}</p>

          <input
            ref={inputRef}
            type="file"
            aria-label="Subir foto de portada"
            accept={IMAGE_ACCEPT_ATTR}
            onChange={(e) => {
              selectFile(e.target.files?.[0]);
              // Permite volver a elegir el mismo archivo
              e.target.value = "";
            }}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
