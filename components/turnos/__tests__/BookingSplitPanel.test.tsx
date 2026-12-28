import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import BookingSplitPanel from "@/components/turnos/BookingSplitPanel";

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
    appointmentId: 0,
    showWhatsapp: false,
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

describe("BookingSplitPanel: resumen del turno", () => {
  it.each(["Servicio", "Profesional"])("muestra Fecha y Horario antes que %s", (label) => {
    render(
      <BookingSplitPanel
        onClose={() => {}}
        selectedDate={new Date(2026, 11, 14, 10, 0)}
        selectedBarber="Ana"
        selectedBarberId={1}
        events={[]}
      />
    );

    const dateRow = screen.getByText("Fecha y Horario");
    const other = screen.getByText(label);

    expect(dateRow.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
