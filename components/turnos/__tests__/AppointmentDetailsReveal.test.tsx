import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import AppointmentDetailsSplitPanel from "@/components/turnos/AppointmentDetailsSplitPanel";
import { Appointment } from "@/lib/types/Appointment";

const state = vi.hoisted(() => ({ loadingServices: false }));

vi.mock("@/lib/hooks/useFetchOnce", () => ({
  useFetchOnce: (key: string) =>
    key === "services"
      ? { data: [], loading: state.loadingServices }
      : { data: undefined, loading: false },
}));
vi.mock("@/lib/context/BusinessContext", () => ({
  useBusinessContext: () => ({
    businessHours: {
      open_time: "09:00",
      close_time: "20:00",
      lunch_start: null,
      lunch_end: null,
      closed_days: [0],
    },
    businessSettings: { slot_step_minutes: 30, business_name: "Barbería" },
    isEnabled: () => false,
  }),
}));
vi.mock("@/lib/repository/appointments", () => ({ updateAppointment: vi.fn(), deleteAppointment: vi.fn() }));
vi.mock("@/lib/repository/arca", () => ({ emitArcaInvoice: vi.fn(), getArcaStatus: vi.fn() }));
vi.mock("@/lib/repository/clients", () => ({ upsertClient: vi.fn() }));
vi.mock("@/lib/repository/services", () => ({ getServices: vi.fn() }));

const original = Element.prototype.scrollIntoView;
const scrollIntoView = vi.fn();

beforeEach(() => {
  state.loadingServices = false;
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  Element.prototype.scrollIntoView = original;
});

const appointment: Appointment = {
  id: 7,
  barber_id: 1,
  client: "Carla",
  phone: "+5491155555555",
  date: "2026-12-14",
  start_time: "10:00",
  end_time: "10:30",
  paid: false,
  price: 1000,
  service_id: 1,
};

const panel = (revealOnMount?: boolean) => (
  <AppointmentDetailsSplitPanel
    onClose={() => {}}
    appointment={appointment}
    barbers={[]}
    revealOnMount={revealOnMount}
  />
);

describe("AppointmentDetailsSplitPanel: mostrar el detalle", () => {
  it("con revealOnMount desplaza una vez, recién cuando termina de cargar", () => {
    state.loadingServices = true;
    const { rerender } = render(panel(true));
    expect(scrollIntoView).not.toHaveBeenCalled();

    state.loadingServices = false;
    rerender(panel(true));
    rerender(panel(true));

    expect(screen.getByDisplayValue("Carla")).toBeInTheDocument();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest", behavior: "smooth" });
  });

  it("sin la prop no desplaza", () => {
    state.loadingServices = true;
    const { rerender } = render(panel());

    state.loadingServices = false;
    rerender(panel());

    expect(screen.getByDisplayValue("Carla")).toBeInTheDocument();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
