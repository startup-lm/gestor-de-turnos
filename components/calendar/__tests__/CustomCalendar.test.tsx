// El CI corre en UTC, donde el error de fecha de las 21:00 no aparece
process.env.TZ = "America/Argentina/Buenos_Aires";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import CustomCalendar from "@/components/calendar/CustomCalendar";
import { Appointment } from "@/lib/types/Appointment";
import { Barber } from "@/lib/types/Barbers";
import { transformAppointmentsToEvents } from "@/utils/appointments";

const mocks = vi.hoisted(() => ({
  calendarData: { events: [] as unknown[], allAppointments: [] as unknown[] },
  business: {} as Record<string, unknown>,
}));

vi.mock("@/lib/hooks/useCalendarData", () => ({ useCalendarData: () => mocks.calendarData }));
vi.mock("@/lib/context/BusinessContext", () => ({ useBusinessContext: () => mocks.business }));

const OPEN_HOUR = 9;
const STEP = 30;
const SLOT_PX = 40;
const TOP = 100;
// Abre 09:00 y cierra 23:00 con pasos de 30 minutos
const SLOTS = 28;

const MONDAY = "2026-12-14";

const barbers: Barber[] = [
  { id: 1, name: "Ana", role: "barber", image: "", email: "", instagram: "" },
];

const appointment: Appointment = {
  id: 7,
  barber_id: 1,
  client: "Carla",
  phone: "+5491155555555",
  date: MONDAY,
  start_time: "10:00",
  end_time: "11:00",
  paid: false,
  price: 1000,
  service_id: 1,
};

const views = [
  { view: "día", isMobile: true, columns: 1 },
  { view: "semana", isMobile: false, columns: 7 },
];

function setup({ isMobile = false, role = "guest" } = {}) {
  const onSlotClick = vi.fn();
  const onEventClick = vi.fn();
  const { container } = render(
    <CustomCalendar
      selectedBarberId={1}
      barbers={barbers}
      role={role}
      isMobile={isMobile}
      onSlotClick={onSlotClick}
      onEventClick={onEventClick}
    />
  );
  const columns = Array.from(container.querySelectorAll<HTMLElement>(".rbc-day-slot"));
  for (const column of columns) {
    vi.spyOn(column, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: TOP,
      top: TOP,
      bottom: TOP + SLOTS * SLOT_PX,
      left: 0,
      right: 100,
      width: 100,
      height: SLOTS * SLOT_PX,
      toJSON: () => ({}),
    });
  }

  const point = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    const index = ((h - OPEN_HOUR) * 60 + m) / STEP;
    return { index, clientX: 50, clientY: TOP + index * SLOT_PX + SLOT_PX / 2 };
  };
  const slot = (time: string, column = 0) =>
    columns[column].querySelectorAll<HTMLElement>(".rbc-time-slot")[point(time).index];
  const clickSlot = (time: string, column = 0) => {
    const { clientX, clientY } = point(time);
    fireEvent.click(slot(time, column), { clientX, clientY });
  };

  return { container, columns, slot, point, clickSlot, onSlotClick, onEventClick };
}

const expectSlot = (onSlotClick: ReturnType<typeof vi.fn>, date: string, start: string, end: string) => {
  expect(onSlotClick).toHaveBeenCalledTimes(1);
  expect(onSlotClick.mock.calls[0][0]).toMatchObject({
    barber_id: 1,
    date,
    start_time: start,
    end_time: end,
  });
};

beforeEach(() => {
  // Lunes 14/12/2026 a las 08:00, antes de abrir
  vi.setSystemTime(new Date(2026, 11, 14, 8, 0));
  mocks.calendarData.events = [];
  mocks.calendarData.allAppointments = [];
  mocks.business = {
    businessHours: {
      open_time: "09:00",
      close_time: "23:00",
      lunch_start: "13:00",
      lunch_end: "14:00",
      closed_days: [0],
    },
    businessSettings: { slot_step_minutes: STEP, business_name: "Barbería" },
    isEnabled: () => false,
  };
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const occupy = () => {
  mocks.calendarData.allAppointments = [appointment];
  mocks.calendarData.events = transformAppointmentsToEvents([appointment], "admin");
};

describe.each(views)("CustomCalendar en vista de $view", ({ isMobile, columns: count }) => {
  it("abre el horario libre con un click, con el día y las horas exactas", () => {
    const { columns, clickSlot, slot, onSlotClick } = setup({ isMobile });
    expect(columns).toHaveLength(count);
    expect(slot("10:00")).toHaveClass("calendar-slot--clickable");

    clickSlot("10:00");

    expectSlot(onSlotClick, MONDAY, "10:00", "10:30");
    expect(onSlotClick.mock.calls[0][1]).toBe(mocks.calendarData.events);
  });

  it("no abre nada con un toque que no termina en click", () => {
    const { slot, point, clickSlot, onSlotClick } = setup({ isMobile });
    const { clientX, clientY } = point("10:00");
    const target = slot("10:00");
    const touch = { identifier: 1, target, clientX, clientY, pageX: clientX, pageY: clientY };

    fireEvent.touchStart(target, { touches: [touch], changedTouches: [touch] });
    fireEvent.touchEnd(target, { touches: [], changedTouches: [touch] });
    expect(onSlotClick).not.toHaveBeenCalled();

    clickSlot("10:00");
    expect(onSlotClick).toHaveBeenCalledTimes(1);
  });

  it("no abre un horario ocupado", () => {
    occupy();
    const { clickSlot, onSlotClick } = setup({ isMobile });

    clickSlot("10:30");
    expect(onSlotClick).not.toHaveBeenCalled();

    clickSlot("11:00");
    expectSlot(onSlotClick, MONDAY, "11:00", "11:30");
  });

  it("no abre un horario pasado para un invitado", () => {
    vi.setSystemTime(new Date(2026, 11, 14, 12, 0));
    const { clickSlot, onSlotClick } = setup({ isMobile });

    clickSlot("10:00");
    expect(onSlotClick).not.toHaveBeenCalled();

    clickSlot("15:00");
    expectSlot(onSlotClick, MONDAY, "15:00", "15:30");
  });

  it("no abre un horario del corte del mediodía", () => {
    const { clickSlot, onSlotClick } = setup({ isMobile });

    clickSlot("13:00");
    clickSlot("13:30");
    expect(onSlotClick).not.toHaveBeenCalled();

    clickSlot("14:00");
    expectSlot(onSlotClick, MONDAY, "14:00", "14:30");
  });

  it("al hacer click en un turno como admin abre el turno y no una reserva", () => {
    occupy();
    const { container, point, onSlotClick, onEventClick } = setup({ isMobile, role: "admin" });
    const content = container.querySelector<HTMLElement>(".rbc-event .rbc-event-content");
    expect(content).not.toBeNull();

    // Las coordenadas apuntan a un horario libre: solo el turno puede frenar la reserva
    const { clientX, clientY } = point("15:00");
    fireEvent.click(content!, { clientX, clientY });

    expect(onEventClick).toHaveBeenCalledTimes(1);
    expect(onEventClick).toHaveBeenCalledWith(appointment);
    expect(onSlotClick).not.toHaveBeenCalled();
  });

  it("un horario de las 21:00 reserva ese mismo día", () => {
    expect(new Date(2026, 11, 14, 21, 0).getTimezoneOffset()).toBe(180);
    const { clickSlot, onSlotClick } = setup({ isMobile });

    clickSlot("21:00");

    expectSlot(onSlotClick, MONDAY, "21:00", "21:30");
  });
});

describe("CustomCalendar en día cerrado", () => {
  it("no abre un horario del domingo cerrado", () => {
    const { clickSlot, onSlotClick } = setup();

    clickSlot("10:00", 6);
    expect(onSlotClick).not.toHaveBeenCalled();

    clickSlot("10:00", 0);
    expectSlot(onSlotClick, MONDAY, "10:00", "10:30");
  });
});

// El equipo en otra zona horaria: una adelantada y una atrasada respecto de Argentina
describe.each(["Europe/Madrid", "America/Los_Angeles"])("CustomCalendar con el equipo en %s", (zone) => {
  let previousTz: string | undefined;

  beforeEach(() => {
    previousTz = process.env.TZ;
    process.env.TZ = zone;
    // Lunes 14/12/2026 a las 12:00 en Argentina
    vi.setSystemTime(new Date("2026-12-14T15:00:00Z"));
  });

  afterEach(() => {
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  });

  it.each(views)("en vista de $view el horario de las 21:00 del lunes se reserva como lunes 21:00", ({ isMobile }) => {
    const { clickSlot, onSlotClick } = setup({ isMobile });

    clickSlot("21:00");

    expectSlot(onSlotClick, MONDAY, "21:00", "21:30");
  });

  it.each(views)("en vista de $view bloquea al invitado lo que ya pasó en Argentina", ({ isMobile }) => {
    const { slot, clickSlot, onSlotClick } = setup({ isMobile });

    expect(slot("10:00")).not.toHaveClass("calendar-slot--clickable");
    clickSlot("10:00");
    clickSlot("11:30");
    expect(onSlotClick).not.toHaveBeenCalled();
  });

  it.each(views)("en vista de $view deja al invitado reservar lo que todavía no pasó en Argentina", ({ isMobile }) => {
    const { slot, clickSlot, onSlotClick } = setup({ isMobile });

    expect(slot("14:00")).toHaveClass("calendar-slot--clickable");
    clickSlot("14:00");

    expectSlot(onSlotClick, MONDAY, "14:00", "14:30");
  });

  it("muestra la semana que corre en Argentina el domingo a la noche", () => {
    // Domingo 20/12 a las 22:00 en Argentina
    vi.setSystemTime(new Date("2026-12-21T01:00:00Z"));
    const { clickSlot, onSlotClick } = setup({ role: "admin" });

    clickSlot("10:00");

    expectSlot(onSlotClick, MONDAY, "10:00", "10:30");
  });

  it("marca como hoy el día que corre en Argentina", () => {
    // Lunes 14/12 a las 21:30 en Argentina
    vi.setSystemTime(new Date("2026-12-15T00:30:00Z"));
    const { columns } = setup();

    expect(columns.map((column) => column.classList.contains("rbc-today"))).toEqual([
      true, false, false, false, false, false, false,
    ]);
  });
});
