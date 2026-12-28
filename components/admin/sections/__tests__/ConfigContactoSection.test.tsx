import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ConfigContactoSection from "@/components/admin/sections/ConfigContactoSection";
import { getBusinessSettings, updateBusinessSettings } from "@/lib/repository/businessSettings";

vi.mock("@/lib/repository/businessSettings", () => ({
  getBusinessSettings: vi.fn(),
  updateBusinessSettings: vi.fn(),
}));
vi.mock("@/lib/context/BusinessContext", () => {
  const refreshConfig = vi.fn(async () => {});
  return { useBusinessContext: () => ({ refreshConfig }) };
});
vi.mock("@/lib/store/useToastStore", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const SOCIALS = [
  { name: "instagram", url: "hooligans", active: true },
  { name: "facebook", url: "", active: false },
  { name: "tiktok", url: "", active: false },
];

let saved: Record<string, unknown>;

beforeEach(() => {
  vi.resetAllMocks();
  saved = { social_media: structuredClone(SOCIALS) };
  vi.mocked(getBusinessSettings).mockImplementation(async () => structuredClone(saved) as never);
  vi.mocked(updateBusinessSettings).mockImplementation(async (p) => ({ ...saved, ...p }) as never);
});

const saveButton = () => screen.getByRole("button", { name: "Guardar cambios" });
const socialsSent = () =>
  (vi.mocked(updateBusinessSettings).mock.calls[0][0] as { social_media: typeof SOCIALS }).social_media;
const toggles = () => screen.getAllByRole("button", { name: /^(Visible|Oculto)$/ });

async function renderSection() {
  render(<ConfigContactoSection />);
  await screen.findByText("Redes sociales");
}

async function save() {
  await waitFor(() => expect(saveButton()).toBeEnabled());
  fireEvent.click(saveButton());
  await waitFor(() => expect(updateBusinessSettings).toHaveBeenCalled());
}

describe("ConfigContactoSection: correo", () => {
  it("agrega la fila Correo si la configuración guardada no la tiene", async () => {
    await renderSection();
    const input = screen.getByLabelText("Correo");
    expect(input).toHaveAttribute("type", "email");
    expect(input).toHaveAttribute("placeholder", "hola@tubarberia.com");
    expect(screen.getByText("Correo")).toBeInTheDocument();
    expect(toggles()).toHaveLength(4);
    expect(saveButton()).toBeDisabled();
  });

  it("también la muestra sin redes guardadas", async () => {
    saved = {};
    await renderSection();
    expect(screen.getByLabelText("Correo")).toHaveValue("");
    expect(toggles()).toHaveLength(4);
  });

  it("no la duplica si ya estaba guardada", async () => {
    saved = { social_media: [...SOCIALS, { name: "email", url: "a@b.com", active: true }] };
    await renderSection();
    expect(screen.getByLabelText("Correo")).toHaveValue("a@b.com");
    expect(toggles()).toHaveLength(4);
  });

  it("conserva la @, habilita guardar y manda el correo", async () => {
    await renderSection();
    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "hola@tubarberia.com" } });
    expect(screen.getByLabelText("Correo")).toHaveValue("hola@tubarberia.com");
    await save();
    expect(socialsSent()).toEqual([...SOCIALS, { name: "email", url: "hola@tubarberia.com", active: false }]);
  });

  it("activar el correo habilita guardar", async () => {
    await renderSection();
    fireEvent.click(toggles()[3]);
    await save();
    expect(socialsSent()[3]).toEqual({ name: "email", url: "", active: true });
  });

  it("editar Instagram también habilita guardar", async () => {
    await renderSection();
    fireEvent.change(screen.getAllByPlaceholderText("usuario")[0], {
      target: { value: "instagram.com/@nuevo" },
    });
    await save();
    expect(socialsSent()[0]).toEqual({ name: "instagram", url: "nuevo", active: true });
  });

  it("ocultar Instagram también habilita guardar", async () => {
    await renderSection();
    fireEvent.click(toggles()[0]);
    await save();
    expect(socialsSent()[0].active).toBe(false);
  });
});
