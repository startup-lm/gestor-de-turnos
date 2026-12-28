import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { isOwnPublicImageUrl } from "@/lib/storage/publicImageUrl";
import { toEditableSettingsPayload } from "@/lib/settings/sanitize";

const OWN = "https://proyecto.supabase.co/storage/v1/object/public/branding/logo.png";

const REJECTED: [string, unknown][] = [
  ["otro host", "https://otro.supabase.co/storage/v1/object/public/branding/logo.png"],
  ["http", "http://proyecto.supabase.co/storage/v1/object/public/branding/logo.png"],
  ["ruta no pública", "https://proyecto.supabase.co/storage/v1/object/sign/branding/logo.png"],
  ["texto que no es URL", "logo.png"],
  ["ruta relativa", "/storage/v1/object/public/branding/logo.png"],
  ["número", 5],
  ["null", null],
  ["undefined", undefined],
];

describe("imagen pública propia", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proyecto.supabase.co");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("acepta una imagen pública del Supabase propio", () => {
    expect(isOwnPublicImageUrl(OWN)).toBe(true);
  });

  it.each(REJECTED)("rechaza %s", (_name, value) => {
    expect(isOwnPublicImageUrl(value)).toBe(false);
  });

  it("sin la variable de Supabase exige igual https y ruta pública", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined);

    expect(isOwnPublicImageUrl("https://otro.supabase.co/storage/v1/object/public/a.png")).toBe(true);
    expect(isOwnPublicImageUrl("http://otro.supabase.co/storage/v1/object/public/a.png")).toBe(false);
    expect(isOwnPublicImageUrl("https://otro.supabase.co/a.png")).toBe(false);
  });

  it("la portada sigue aceptando la imagen propia y descartando las demás", () => {
    expect(toEditableSettingsPayload({ hero_photo: OWN })).toEqual({ hero_photo: OWN });
    for (const [, value] of REJECTED.slice(0, 6)) {
      expect(toEditableSettingsPayload({ hero_photo: value })).toEqual({});
    }
    expect(toEditableSettingsPayload({ hero_photo: "" })).toEqual({ hero_photo: null });
    expect(toEditableSettingsPayload({ hero_photo: null })).toEqual({ hero_photo: null });
  });
});
