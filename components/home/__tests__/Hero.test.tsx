import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Hero from "@/components/home/Hero";

const ctx = vi.hoisted(() => ({ settings: {} as Record<string, unknown> }));

vi.mock("@/lib/context/BusinessContext", () => ({
  useBusinessContext: () => ({ businessSettings: ctx.settings, businessHours: {}, isEnabled: () => false }),
}));
vi.mock("@/components/home/HeroActions", () => ({ default: () => null }));
vi.mock("@/components/reviews/GoogleRatingBadge", () => ({ default: () => null }));
vi.mock("@/utils/businessHours", () => ({
  getBusinessOpenStatus: () => null,
  getScheduleSummary: () => "",
}));
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : src.src} alt={alt} />
  ),
}));

const background = () => screen.getByAltText("Barbería fondo").getAttribute("src");

describe("Hero", () => {
  it("usa la portada cargada por el local", () => {
    ctx.settings = { hero_photo: "https://abc.supabase.co/storage/v1/object/public/local_photos/portada.jpg" };
    render(<Hero />);
    expect(background()).toBe("https://abc.supabase.co/storage/v1/object/public/local_photos/portada.jpg");
  });

  it.each([undefined, null, ""])("usa la genérica con hero_photo %j", (hero_photo) => {
    ctx.settings = { hero_photo };
    render(<Hero />);
    expect(background()).toContain("home");
  });
});
