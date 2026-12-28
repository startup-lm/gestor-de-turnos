import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import manifest from "@/app/manifest";

const getCalendarConfig = vi.hoisted(() => vi.fn());

vi.mock("@/lib/repository/calendar", () => ({ getCalendarConfig }));

const LOGO = "https://proyecto.supabase.co/storage/v1/object/public/branding/logo.png";
const GENERIC = [
  { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
  { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
];
const withLogo = (business_logo: string | null) =>
  getCalendarConfig.mockResolvedValue({ businessSettings: { business_logo } });

describe("manifiesto: íconos", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proyecto.supabase.co");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("con logo apunta a la ruta de íconos", async () => {
    withLogo(LOGO);

    expect((await manifest()).icons).toEqual([
      { src: "/app-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png" },
    ]);
  });

  it.each([
    ["sin logo", null],
    ["con un logo de otro host", "https://otro.example/storage/v1/object/public/branding/logo.png"],
  ])("%s usa los genéricos", async (_name, logo) => {
    withLogo(logo);

    expect((await manifest()).icons).toEqual(GENERIC);
  });
});
