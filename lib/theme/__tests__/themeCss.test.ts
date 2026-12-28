import { describe, it, expect } from "vitest";
import { deriveSurfaceColors, buildThemeCss } from "@/lib/theme/themeCss";

const KEYS = [
  "--color-slate-800",
  "--color-slate-900",
  "--color-slate-950",
  "--bg-navbar",
  "--bg-carousel",
  "--surface-deep",
  "--surface-toast",
  "--hero-overlay",
];

const TABLE: [string, string][] = [
  ["#0F172A", "#1e293b #0f172a #020617 #020617 #111827 #0a0f1d #0b132b #050811"],
  ["#1A1A1A", "#2b2b2b #1a1a1a #090909 #090909 #1b1b1b #121212 #171717 #0a0a0a"],
  ["#000000", "#161616 #070707 #000000 #000000 #070707 #030303 #050505 #010101"],
  ["#3B0A0A", "#482424 #36110f #210102 #210102 #321514 #270d0a #370706 #1a0807"],
];

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function expectClose(actual: string | undefined, expected: string, label: string) {
  expect(actual, label).toMatch(/^#[0-9a-f]{6}$/);
  const a = channels(actual as string);
  channels(expected).forEach((value, i) => {
    expect(Math.abs(a[i] - value), `${label}: ${actual} vs ${expected}`).toBeLessThanOrEqual(1);
  });
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const declaration = (css: string, name: string) =>
  css.match(new RegExp(`${name}:\\s*([^;}]+?)\\s*!important`))?.[1];

describe("deriveSurfaceColors", () => {
  it.each(TABLE)("deriva las 8 superficies para %s", (background, expected) => {
    const result = deriveSurfaceColors(background);
    expect(Object.keys(result ?? {}).sort()).toEqual([...KEYS].sort());
    expected.split(" ").forEach((value, i) => expectClose(result?.[KEYS[i]], value, KEYS[i]));
  });

  it("acepta la forma corta #RGB", () => {
    expect(deriveSurfaceColors("#000")).toEqual(deriveSurfaceColors("#000000"));
    expect(deriveSurfaceColors("#000")).not.toBeNull();
  });

  it.each(["#1A1A1A", "#000000", "#3B0A0A", "#0B3D2E", "#3A3A3A", "#1E3A8A", "#4B2E83"])(
    "slate-400 mantiene contraste 4,5 sobre el slate-800 derivado de %s",
    (background) => {
      const surface = deriveSurfaceColors(background)?.["--color-slate-800"];
      expect(surface).toBeDefined();
      const ratio = (luminance("#94a3b8") + 0.05) / (luminance(surface as string) + 0.05);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    }
  );

  it.each(["#FFFFFF", "#F5E6D3", "red", "", undefined, null])("devuelve null para %s", (value) => {
    expect(deriveSurfaceColors(value)).toBeNull();
  });
});

describe("buildThemeCss", () => {
  it.each([undefined, null, {}])("devuelve vacío sin colores (%s)", (colors) => {
    expect(buildThemeCss(colors)).toBe("");
  });

  it("escribe los colores del cliente y las superficies derivadas del fondo", () => {
    const css = buildThemeCss({
      background: "#1A1A1A",
      foreground: "#FFFFFF",
      primary: "#5B3A29",
      secondary: "#EDE0C8",
      accent: "#D2B48C",
    });
    expect(css.startsWith(":root{")).toBe(true);
    expect(css.endsWith("}")).toBe(true);
    expect(declaration(css, "--background")).toBe("#1A1A1A");
    expect(declaration(css, "--foreground")).toBe("#FFFFFF");
    expect(declaration(css, "--primary")).toBe("#5B3A29");
    expect(declaration(css, "--secondary")).toBe("#EDE0C8");
    expect(declaration(css, "--accent")).toBe("#D2B48C");
    TABLE[1][1].split(" ").forEach((value, i) => expectClose(declaration(css, KEYS[i]), value, KEYS[i]));
  });

  it("con colores parciales solo escribe los presentes", () => {
    const css = buildThemeCss({ accent: "#D2B48C" });
    expect(declaration(css, "--accent")).toBe("#D2B48C");
    expect(css).not.toContain("--background");
    expect(css).not.toContain("--color-slate");
  });

  it("con fondo claro no deriva superficies", () => {
    const css = buildThemeCss({ background: "#FFFFFF" });
    expect(declaration(css, "--background")).toBe("#FFFFFF");
    expect(css).not.toContain("--color-slate");
    expect(css).not.toContain("--bg-navbar");
  });

  it("omite un valor que intenta cerrar el style", () => {
    expect(buildThemeCss({ background: "red;}</style><script>" })).toBe("");
  });

  it("omite solo el valor malicioso y conserva el resto", () => {
    const css = buildThemeCss({ primary: "red;}</style><script>", accent: "#D2B48C" });
    expect(declaration(css, "--accent")).toBe("#D2B48C");
    expect(css).not.toContain("--primary");
    expect(css).not.toContain("<");
  });

  it("omite un valor de más de 64 caracteres", () => {
    expect(buildThemeCss({ accent: "a".repeat(65) })).toBe("");
  });
});
