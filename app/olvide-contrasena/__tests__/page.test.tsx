import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import OlvideContrasenaPage, { metadata } from "@/app/olvide-contrasena/page";

vi.mock("@/lib/repository/auth", () => ({ resetPassword: vi.fn() }));

describe("olvide-contrasena: textos", () => {
  it("el título de la pantalla usa mayúscula solo al principio", () => {
    render(<OlvideContrasenaPage />);

    expect(screen.getByRole("heading", { level: 1 }).textContent?.trim()).toBe("Recuperar contraseña");
  });

  it("el título de la pestaña también", () => {
    expect(metadata.title).toBe("Recuperar contraseña | Barbería");
  });
});
