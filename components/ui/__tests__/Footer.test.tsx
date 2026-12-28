import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Footer from "@/components/ui/Footer";

const ctx = vi.hoisted(() => ({ socials: [] as { name: string; url: string; active: boolean }[] }));

vi.mock("@/lib/context/BusinessContext", () => ({
  useBusinessContext: () => ({ businessSettings: { social_media: ctx.socials } }),
}));

describe("Footer: correo", () => {
  it("enlaza el correo con mailto y sin abrir otra pestaña", () => {
    ctx.socials = [
      { name: "instagram", url: "hooligans", active: true },
      { name: "email", url: "hola@tubarberia.com", active: true },
    ];
    render(<Footer />);
    const link = screen.getByRole("link", { name: "Escribinos por correo" });
    expect(link).toHaveAttribute("href", "mailto:hola@tubarberia.com");
    expect(link).not.toHaveAttribute("target");
    expect(link).not.toHaveAttribute("rel");
    expect(screen.getByRole("link", { name: "instagram" })).toHaveAttribute("target", "_blank");
  });

  it("no muestra el correo oculto", () => {
    ctx.socials = [{ name: "email", url: "hola@tubarberia.com", active: false }];
    render(<Footer />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
