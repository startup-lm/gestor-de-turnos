import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import TurnoInlineView from "@/components/turnos/TurnoInlineView";

const original = Element.prototype.scrollIntoView;
const scrollIntoView = vi.fn();

beforeEach(() => {
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  Element.prototype.scrollIntoView = original;
});

const view = (onBack: () => void) => (
  <TurnoInlineView onBack={onBack}>
    <p>Contenido del panel</p>
  </TurnoInlineView>
);

describe("TurnoInlineView", () => {
  it("dibuja el contenido y el botón Volver", () => {
    render(view(vi.fn()));

    expect(screen.getByTestId("turno-view")).toHaveTextContent("Contenido del panel");
    expect(screen.getByRole("button", { name: "Volver" })).toBeInTheDocument();
  });

  it("llama a onBack una vez al tocar Volver", () => {
    const onBack = vi.fn();
    render(view(onBack));

    fireEvent.click(screen.getByRole("button", { name: "Volver" }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("no llama a onBack al hacer click en el contenido", () => {
    const onBack = vi.fn();
    render(view(onBack));

    fireEvent.click(screen.getByText("Contenido del panel"));

    expect(onBack).not.toHaveBeenCalled();
  });

  it("desplaza la página hasta el inicio de la vista una sola vez al montarse", () => {
    const { rerender } = render(view(vi.fn()));
    rerender(view(vi.fn()));

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByTestId("turno-view"));
  });

  it("no usa posición fija ni fondo superpuesto", () => {
    const { container } = render(view(vi.fn()));

    expect(screen.getByTestId("turno-view")).toBeInTheDocument();
    expect(container.querySelector(".fixed, .inset-0")).toBeNull();
  });
});
