import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { generateMetadata } from "@/app/layout";

const getCalendarConfig = vi.hoisted(() => vi.fn());

vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "inter" }),
  Montserrat: () => ({ variable: "montserrat" }),
}));
vi.mock("@/components/providers/ClientProviders", () => ({ default: () => null }));
vi.mock("@/lib/repository/calendar", () => ({ getCalendarConfig }));

describe("metadatos: íconos", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proyecto.supabase.co");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("con logo apunta a la ruta de íconos", async () => {
    getCalendarConfig.mockResolvedValue({
      businessSettings: {
        business_logo: "https://proyecto.supabase.co/storage/v1/object/public/branding/logo.png",
      },
    });

    expect((await generateMetadata()).icons).toEqual({ icon: "/app-icon/192", apple: "/app-icon/180" });
  });

  it("sin logo usa el genérico", async () => {
    getCalendarConfig.mockResolvedValue({ businessSettings: {} });

    expect((await generateMetadata()).icons).toEqual({
      icon: "/icon-192x192.png",
      apple: "/icon-192x192.png",
    });
  });
});
