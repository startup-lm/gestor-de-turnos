import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useBarberCutsData } from "@/lib/hooks/useBarberCutsdata";
import { getTotalAndRevenueForAllBarbers } from "@/lib/repository/appointments";
import { getBarbers } from "@/lib/repository/barbers";
import { Barber } from "@/lib/types/Barbers";

vi.mock("@/lib/repository/appointments", () => ({ getTotalAndRevenueForAllBarbers: vi.fn() }));
vi.mock("@/lib/repository/barbers", () => ({ getBarbers: vi.fn() }));

// Fechas constantes: en estas pruebas solo puede cambiar el array de barberos
const START = new Date(2026, 11, 1);
const END = new Date(2026, 11, 15);
const OTHER_END = new Date(2026, 11, 31);

const barber = (id: number, name: string): Barber => ({
  id,
  name,
  role: "barber",
  image: "",
  email: "",
  instagram: "",
});
const ana = barber(1, "Ana");
const beto = barber(2, "Beto");

const total = (barberId: number, pastAppt: number) => ({
  barberId,
  totalAppt: pastAppt + 1,
  totalRevenue: pastAppt * 1000,
  totalCommission: pastAppt * 500,
  pastAppt,
});
const response = () => ({
  barberTotals: [total(1, 3), total(2, 5), total(99, 1)],
  paymentMethodTotals: { Efectivo: 9000 },
});

const EXPECTED_PIE = [
  { name: "Ana", value: 3 },
  { name: "Beto", value: 5 },
  { name: "Desconocido", value: 1 },
];

// Deja correr los efectos y promesas pendientes
const settle = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 30));
});

beforeEach(() => {
  vi.resetAllMocks();
  let calls = 0;
  // Desde el pedido 10 no resuelve: un bucle hace fallar la prueba en vez de colgarla
  vi.mocked(getTotalAndRevenueForAllBarbers).mockImplementation((() => {
    calls += 1;
    return calls < 10 ? Promise.resolve(response()) : new Promise(() => {});
  }) as never);
  vi.mocked(getBarbers).mockImplementation((async () => [ana, beto]) as never);
});

describe("useBarberCutsData", () => {
  it("pide una sola vez aunque reciba un array nuevo en cada render", async () => {
    const { result, rerender } = renderHook(() => useBarberCutsData(START, END, [ana, beto]));
    await waitFor(() => expect(result.current.barberTotals).toHaveLength(3));
    const barberTotals = result.current.barberTotals;

    for (let i = 0; i < 3; i++) {
      rerender();
      await settle();
    }

    expect(getTotalAndRevenueForAllBarbers).toHaveBeenCalledTimes(1);
    expect(getBarbers).not.toHaveBeenCalled();
    expect(result.current.barberTotals).toBe(barberTotals);
    expect(result.current.pieData).toEqual(EXPECTED_PIE);
    expect(result.current.summary).toEqual({ totalAppt: 12, totalRevenue: 9000 });
    expect(result.current.paymentTotals).toEqual({ Efectivo: 9000 });
  });

  it("vuelve a pedir cuando cambia el rango de fechas", async () => {
    const { rerender } = renderHook(({ end }) => useBarberCutsData(START, end, [ana, beto]), {
      initialProps: { end: END },
    });
    await settle();

    rerender({ end: OTHER_END });
    await settle();

    expect(getTotalAndRevenueForAllBarbers).toHaveBeenCalledTimes(2);
    expect(getTotalAndRevenueForAllBarbers).toHaveBeenLastCalledWith(START, OTHER_END);
  });

  it("con un array vacío nuevo en cada render pide los barberos y los totales una sola vez", async () => {
    const { result, rerender } = renderHook(() => useBarberCutsData(START, END, []));
    await waitFor(() => expect(result.current.pieData).toEqual(EXPECTED_PIE));

    for (let i = 0; i < 3; i++) {
      rerender();
      await settle();
    }

    expect(getBarbers).toHaveBeenCalledTimes(1);
    expect(getTotalAndRevenueForAllBarbers).toHaveBeenCalledTimes(1);
  });
});
