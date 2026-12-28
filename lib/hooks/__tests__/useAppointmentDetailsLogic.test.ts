import type { FormEvent } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useAppointmentDetailsLogic } from "@/lib/hooks/useAppointmentDetailsLogic";
import { updateAppointment } from "@/lib/repository/appointments";
import { upsertClient } from "@/lib/repository/clients";
import { formatLocalDate } from "@/lib/dates/argentina";
import type { Appointment } from "@/lib/types/Appointment";

vi.mock("@/lib/hooks/useFetchOnce", () => {
  const result = { data: [{ id: 1, name: "Corte", duration: 30, price: 1000 }], loading: false };
  return { useFetchOnce: () => result };
});
vi.mock("@/lib/repository/appointments", () => ({
  updateAppointment: vi.fn(),
  deleteAppointment: vi.fn(),
}));
vi.mock("@/lib/repository/clients", () => ({ upsertClient: vi.fn() }));
vi.mock("@/lib/repository/services", () => ({ getServices: vi.fn() }));
vi.mock("@/lib/store/useToastStore", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// start_time y end_time en HH:MM, como los devuelve la API
function renderAppointment(start_time: string, end_time: string) {
  const appointment: Appointment = {
    id: 10,
    client: "Juan",
    barber_id: 2,
    date: "2026-12-29",
    start_time,
    end_time,
    phone: "+5491123456789",
    paid: false,
    price: 1000,
    service_id: 1,
  };
  return renderHook(() => useAppointmentDetailsLogic(appointment, []));
}

type Hook = ReturnType<typeof renderAppointment>["result"];

async function save(result: Hook) {
  await act(async () => {
    await result.current.handleUpdate({ preventDefault: vi.fn() } as unknown as FormEvent);
  });
  expect(updateAppointment).toHaveBeenCalledTimes(1);
  const [id, updates] = vi.mocked(updateAppointment).mock.calls[0];
  expect(id).toBe(10);
  return updates;
}

describe("useAppointmentDetailsLogic: fecha del turno al editar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(updateAppointment).mockResolvedValue({ success: true });
    vi.mocked(upsertClient).mockResolvedValue(null);
  });

  it("un turno de las 21:00 sin tocar no tiene cambios y conserva su fecha", () => {
    const { result } = renderAppointment("21:00", "21:30");

    expect(formatLocalDate(result.current.date!)).toBe("2026-12-29");
    expect(result.current.hasChanges).toBe(false);
  });

  it("cambiar solo el cliente de un turno de las 21:00 no cambia la fecha", async () => {
    const { result } = renderAppointment("21:00", "21:30");

    act(() => result.current.setClient("Pedro"));
    const updates = await save(result);

    expect(updates.client).toBe("Pedro");
    expect(updates).not.toHaveProperty("date");
  });

  it("elegir el 30 a las 21:00 guarda 2026-12-30", async () => {
    const { result } = renderAppointment("21:00", "21:30");

    act(() => result.current.setDate(new Date(2026, 11, 30, 21, 0)));
    const updates = await save(result);

    expect(updates.date).toBe("2026-12-30");
  });

  it.each([
    ["20:30", "21:00"],
    ["23:00", "23:30"],
  ])("cambiar el cliente de un turno de las %s no cambia la fecha", async (start, end) => {
    const { result } = renderAppointment(start, end);

    act(() => result.current.setClient("Pedro"));
    const updates = await save(result);

    expect(updates.client).toBe("Pedro");
    expect(updates).not.toHaveProperty("date");
  });

  it("pasar de las 20:30 a las 21:30 recalcula la hora de fin sin cambiar la fecha", async () => {
    const { result } = renderAppointment("20:30", "21:00");

    act(() => result.current.setStartTime("21:30"));
    const updates = await save(result);

    expect(updates.start_time).toBe("21:30");
    expect(updates.end_time).toBe("22:00");
    expect(updates).not.toHaveProperty("date");
  });
});
