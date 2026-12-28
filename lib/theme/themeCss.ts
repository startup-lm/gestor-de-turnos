import type { ThemeColors } from "@/lib/types/BusinessSettings";

/** Fondo azul con el que se diseñó el sitio: los desplazamientos se miden contra él. */
const REFERENCE = "#0f172a";

/** Superficies azules del diseño, que se recalculan según el fondo del cliente. */
const SURFACE_BASES: Record<string, string> = {
  "--color-slate-800": "#1e293b",
  "--color-slate-900": "#0f172a",
  "--color-slate-950": "#020617",
  "--bg-navbar": "#020617",
  "--bg-carousel": "#111827",
  "--surface-deep": "#0a0f1d",
  "--surface-toast": "#0b132b",
  "--hero-overlay": "#050811",
};

const THEME_KEYS = ["background", "foreground", "primary", "secondary", "accent"] as const;

/** Solo valores que no pueden cerrar el `<style>` ni agregar reglas. */
const SAFE_VALUE = /^[#\w\s(),.%\/-]{1,64}$/;

type Oklch = { L: number; C: number; H: number };

function toOklch(hex: string): Oklch {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const s = parseInt(hex.slice(i, i + 2), 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const labA = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const labB = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    C: Math.hypot(labA, labB),
    H: Math.atan2(labB, labA),
  };
}

function toHex({ L, C, H }: Oklch): string {
  const a = C * Math.cos(H);
  const b = C * Math.sin(H);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => {
    const gamma = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    const byte = Math.min(255, Math.max(0, Math.round(gamma * 255)));
    return byte.toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

function normalizeHex(value: string): string | null {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(value)) return value.toLowerCase().replace(/[0-9a-f]/g, "$&$&");
  return null;
}

/**
 * Superficies con el tono del fondo del cliente (en OKLCH).
 * Devuelve null si el fondo no es un hex válido o es claro.
 */
export function deriveSurfaceColors(background: string | null | undefined): Record<string, string> | null {
  const hex = background ? normalizeHex(background) : null;
  if (!hex) return null;
  const target = toOklch(hex);
  if (target.L > 0.5) return null;

  const reference = toOklch(REFERENCE);
  const lightnessShift = Math.min(0.055, Math.max(-0.08, target.L - reference.L));
  const chromaScale = Math.min(1.5, target.C / reference.C);
  const hueShift = target.H - reference.H;

  return Object.fromEntries(
    Object.entries(SURFACE_BASES).map(([name, base]) => {
      const color = toOklch(base);
      return [
        name,
        toHex({
          L: Math.max(0, color.L + lightnessShift),
          C: color.C * chromaScale,
          H: color.H + hueShift,
        }),
      ];
    })
  );
}

/** CSS del tema del cliente para el `<style>` global. Devuelve "" si no hay nada que escribir. */
export function buildThemeCss(colors: ThemeColors | null | undefined): string {
  if (!colors) return "";
  const variables: [string, string][] = [];
  for (const key of THEME_KEYS) {
    const value = colors[key];
    if (value && SAFE_VALUE.test(value)) variables.push([`--${key}`, value]);
  }
  variables.push(...Object.entries(deriveSurfaceColors(colors.background) ?? {}));
  if (variables.length === 0) return "";
  return `:root{${variables.map(([name, value]) => `${name}: ${value} !important;`).join("")}}`;
}
