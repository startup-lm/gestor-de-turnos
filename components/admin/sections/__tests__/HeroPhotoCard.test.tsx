import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import HeroPhotoCard from "@/components/admin/sections/identidad/HeroPhotoCard";
import { toast } from "@/lib/store/useToastStore";

vi.mock("@/lib/store/useToastStore", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : src.src} alt={alt} />
  ),
}));

const URL_SAVED = "https://abc.supabase.co/storage/v1/object/public/local_photos/portada.jpg";

function setup(over: Partial<React.ComponentProps<typeof HeroPhotoCard>> = {}) {
  const props = {
    photoUrl: null,
    previewUrl: null,
    pending: null,
    onSelect: vi.fn(),
    onCancel: vi.fn(),
    onUseDefault: vi.fn(),
    ...over,
  };
  render(<HeroPhotoCard {...props} />);
  return props;
}

const input = () => screen.getByLabelText("Subir foto de portada") as HTMLInputElement;
const preview = () => screen.getByAltText("Portada del inicio").getAttribute("src");
const jpg = () => new File(["x"], "portada.jpg", { type: "image/jpeg" });

beforeEach(() => vi.clearAllMocks());

describe("HeroPhotoCard", () => {
  it("muestra los textos y la imagen genérica sin portada", () => {
    setup();
    expect(screen.getByText("Foto de portada")).toBeInTheDocument();
    expect(screen.getByText("Inicio")).toBeInTheDocument();
    expect(
      screen.getByText("Imagen de fondo de la página de inicio. Si no cargás ninguna, se usa la genérica.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Subir portada/ })).toBeInTheDocument();
    expect(input().type).toBe("file");
    expect(preview()).toContain("home");
    expect(screen.queryByRole("button", { name: /Usar la genérica/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Quitar archivo/ })).toBeNull();
  });

  it("avisa el archivo válido y limpia el input para poder elegirlo de nuevo", () => {
    const props = setup();
    const setValue = vi.fn();
    Object.defineProperty(input(), "value", { configurable: true, get: () => "", set: setValue });
    const file = jpg();
    fireEvent.change(input(), { target: { files: [file] } });
    expect(props.onSelect).toHaveBeenCalledWith(file);
    expect(setValue).toHaveBeenCalledWith("");
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("acepta un archivo arrastrado", () => {
    const props = setup();
    const file = jpg();
    fireEvent.drop(screen.getByText("Foto de portada"), { dataTransfer: { files: [file] } });
    expect(props.onSelect).toHaveBeenCalledWith(file);
  });

  it("rechaza un archivo inválido con un aviso", () => {
    const props = setup();
    fireEvent.change(input(), { target: { files: [new File(["x"], "a.pdf", { type: "application/pdf" })] } });
    expect(toast.error).toHaveBeenCalledWith("Formato no permitido. Subí una imagen JPG, PNG, WEBP o GIF.");
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it("con un archivo pendiente permite quitarlo y oculta Usar la genérica", () => {
    const props = setup({
      photoUrl: URL_SAVED,
      previewUrl: "blob:http://localhost/preview",
      pending: { name: "nueva.jpg", size: 2048 },
    });
    expect(preview()).toBe("blob:http://localhost/preview");
    expect(screen.getByRole("button", { name: /Cambiar archivo/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Usar la genérica/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Quitar archivo/ }));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it("con portada guardada permite volver a la genérica", () => {
    const props = setup({ photoUrl: URL_SAVED });
    expect(preview()).toBe(URL_SAVED);
    fireEvent.click(screen.getByRole("button", { name: /Usar la genérica/ }));
    expect(props.onUseDefault).toHaveBeenCalledTimes(1);
  });
});
