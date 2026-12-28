import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import BookingSplitPanel from "@/components/turnos/BookingSplitPanel";

const state = vi.hoisted(() => ({ confirmed: false }));
const service = { id: 1, name: "Corte clásico", price: 10000, duration: 30, image: "" };

vi.mock("@/lib/hooks/useReservarLogic", () => ({
  useReservarLogic: () => ({
    isGuest: true,
    services: [service],
    selectedServiceId: 1,
    setSelectedServiceId: vi.fn(),
    name: "",
    setName: vi.fn(),
    phone: "",
    setPhone: vi.fn(),
    loading: false,
    appointmentId: state.confirmed ? 55 : 0,
    showWhatsapp: state.confirmed,
    bienvenidaName: null,
    isDisabled: true,
    handleReservar: vi.fn(),
    assignedBarber: { id: 1, name: "Ana" },
    confirmedService: null,
  }),
}));
vi.mock("@/lib/context/BusinessContext", () => ({
  useBusinessContext: () => ({ businessSettings: { business_name: "Barbería" } }),
}));

const original = Element.prototype.scrollIntoView;
const scrollIntoView = vi.fn();

beforeEach(() => {
  state.confirmed = false;
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  Element.prototype.scrollIntoView = original;
});

const panel = (revealOnMount?: boolean) => (
  <BookingSplitPanel
    onClose={() => {}}
    selectedDate={new Date(2026, 11, 14, 10, 0)}
    selectedBarber="Ana"
    selectedBarberId={1}
    events={[]}
    revealOnMount={revealOnMount}
  />
);

describe("BookingSplitPanel: resumen del turno", () => {
  it.each(["Servicio", "Profesional"])("muestra Fecha y Horario antes que %s", (label) => {
    render(panel());

    const dateRow = screen.getByText("Fecha y Horario");
    const other = screen.getByText(label);

    expect(dateRow.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("BookingSplitPanel: mostrar el comprobante al confirmar", () => {
  it("sin revealOnMount lleva el inicio del comprobante a la vista una sola vez", () => {
    const { container, rerender } = render(panel());
    expect(scrollIntoView).not.toHaveBeenCalled();

    state.confirmed = true;
    rerender(panel());
    rerender(panel());

    const receipt = container.firstElementChild;
    expect(receipt).toHaveTextContent("¡Turno confirmado!");
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "start" }));
    expect(scrollIntoView.mock.contexts[0]).toBe(receipt);
  });

  it("con revealOnMount lleva el comprobante a la vista con el menor desplazamiento", () => {
    const { container, rerender } = render(panel(true));
    scrollIntoView.mockClear();

    state.confirmed = true;
    rerender(panel(true));
    rerender(panel(true));

    const receipt = container.firstElementChild;
    expect(receipt).toHaveTextContent("¡Turno confirmado!");
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "nearest" }));
    expect(scrollIntoView.mock.contexts[0]).toBe(receipt);
  });
});
