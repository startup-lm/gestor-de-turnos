import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ConfigIdentidadSection from "@/components/admin/sections/ConfigIdentidadSection";
import { uploadImage, deleteImage } from "@/lib/repository/storage";
import { getBusinessSettings, updateBusinessSettings } from "@/lib/repository/businessSettings";
import { toast } from "@/lib/store/useToastStore";

vi.mock("@/lib/repository/storage", () => ({ uploadImage: vi.fn(), deleteImage: vi.fn() }));
vi.mock("@/lib/repository/businessSettings", () => ({
  getBusinessSettings: vi.fn(),
  updateBusinessSettings: vi.fn(),
}));
vi.mock("@/lib/context/BusinessContext", () => {
  const refreshConfig = vi.fn(async () => {});
  return { useBusinessContext: () => ({ refreshConfig }) };
});
vi.mock("@/lib/store/useToastStore", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : src.src} alt={alt} />
  ),
}));

const BASE = "https://abc.supabase.co/storage/v1/object/public/local_photos";
const OLD = `${BASE}/vieja.jpg`;
const NEW = `${BASE}/nueva.jpg`;
const NEW_RETRY = `${BASE}/nueva-2.jpg`;

let settings: Record<string, unknown>;

beforeEach(() => {
  vi.resetAllMocks();
  settings = { business_name: "Hooligans", our_story: [], hero_photo: OLD };
  vi.mocked(getBusinessSettings).mockImplementation(async () => ({ ...settings }) as never);
  vi.mocked(updateBusinessSettings).mockImplementation(async (payload) => ({ ...settings, ...payload }) as never);
  vi.mocked(uploadImage).mockResolvedValue(NEW);
  vi.mocked(deleteImage).mockResolvedValue(undefined);
});

const saveButton = () => screen.getByRole("button", { name: "Guardar cambios" });
const file = () => new File(["x"], "portada.jpg", { type: "image/jpeg" });
const payload = (call = 0) => vi.mocked(updateBusinessSettings).mock.calls[call][0] as Record<string, unknown>;

async function renderSection() {
  render(<ConfigIdentidadSection />);
  await screen.findByText("Foto de portada");
}

function chooseFile(chosen = file()) {
  fireEvent.change(screen.getByLabelText("Subir foto de portada"), { target: { files: [chosen] } });
  return chosen;
}

describe("ConfigIdentidadSection: foto de portada", () => {
  it("sube la foto nueva y borra la anterior recién después de guardar", async () => {
    await renderSection();
    expect(saveButton()).toBeDisabled();
    const chosen = chooseFile();
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());

    await waitFor(() => expect(deleteImage).toHaveBeenCalledWith("local_photos", OLD));
    expect(uploadImage).toHaveBeenCalledWith("local_photos", chosen);
    expect(payload().hero_photo).toBe(NEW);
    expect(payload()).not.toHaveProperty("hero_saved");
    expect(vi.mocked(deleteImage).mock.invocationCallOrder[0]).toBeGreaterThan(
      vi.mocked(updateBusinessSettings).mock.invocationCallOrder[0]
    );
  });

  it("si el guardado falla no borra nada y el reintento manda la foto nueva", async () => {
    vi.mocked(uploadImage).mockResolvedValueOnce(NEW).mockResolvedValueOnce(NEW_RETRY);
    vi.mocked(updateBusinessSettings).mockRejectedValueOnce(new Error("falló"));
    await renderSection();
    const chosen = chooseFile();
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("falló"));
    await waitFor(() => expect(saveButton()).toBeEnabled());
    expect(deleteImage).not.toHaveBeenCalled();

    fireEvent.click(saveButton());
    await waitFor(() => expect(deleteImage).toHaveBeenCalledWith("local_photos", OLD));
    expect(uploadImage).toHaveBeenCalledTimes(2);
    expect(vi.mocked(uploadImage).mock.calls[1]).toEqual(["local_photos", chosen]);
    expect(payload(1).hero_photo).toBe(NEW_RETRY);
    expect(deleteImage).toHaveBeenCalledTimes(1);
  });

  it("Usar la genérica guarda null y después borra la anterior", async () => {
    await renderSection();
    fireEvent.click(screen.getByRole("button", { name: /Usar la genérica/ }));
    await waitFor(() => expect(saveButton()).toBeEnabled());
    expect(deleteImage).not.toHaveBeenCalled();
    fireEvent.click(saveButton());

    await waitFor(() => expect(deleteImage).toHaveBeenCalledWith("local_photos", OLD));
    expect(payload().hero_photo).toBeNull();
    expect(uploadImage).not.toHaveBeenCalled();
    expect(vi.mocked(deleteImage).mock.invocationCallOrder[0]).toBeGreaterThan(
      vi.mocked(updateBusinessSettings).mock.invocationCallOrder[0]
    );
  });

  it("Descartar quita el archivo pendiente y no sube nada", async () => {
    await renderSection();
    chooseFile();
    fireEvent.click(await screen.findByRole("button", { name: "Descartar" }));
    await waitFor(() => expect(saveButton()).toBeDisabled());

    fireEvent.change(screen.getByLabelText(/Slogan/), { target: { value: "Otro" } });
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(uploadImage).not.toHaveBeenCalled();
    expect(deleteImage).not.toHaveBeenCalled();
    expect(payload().hero_photo).toBe(OLD);
  });
});
