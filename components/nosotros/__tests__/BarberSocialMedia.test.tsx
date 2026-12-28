import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import BarberSocialMedia from "@/components/nosotros/BarberSocialMedia";

describe("BarberSocialMedia", () => {
  it("un enlace mailto no abre otra pestaña", () => {
    render(<BarberSocialMedia url="mailto:a@b.com" icon={null} text="Escribinos por correo" />);
    const link = screen.getByRole("link", { name: "Escribinos por correo" });
    expect(link).toHaveAttribute("href", "mailto:a@b.com");
    expect(link).not.toHaveAttribute("target");
    expect(link).not.toHaveAttribute("rel");
  });

  it("un enlace web sigue abriendo en otra pestaña", () => {
    render(<BarberSocialMedia url="https://www.instagram.com/x" icon={null} text="Seguinos en Instagram" />);
    const link = screen.getByRole("link", { name: "Seguinos en Instagram" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});
