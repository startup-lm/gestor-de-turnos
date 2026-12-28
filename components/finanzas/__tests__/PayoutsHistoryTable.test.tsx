import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import PayoutsHistoryTable from "@/components/finanzas/PayoutsHistoryTable";
import { getCommissionPayouts } from "@/lib/repository/cash";

vi.mock("@/lib/repository/cash", () => ({ getCommissionPayouts: vi.fn(), voidCommissionPayout: vi.fn() }));
vi.mock("@/lib/store/useToastStore", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const payout = (over: Record<string, unknown>) => ({
  id: 1,
  barber_id: 1,
  period_start: "2026-12-01",
  period_end: "2026-12-15",
  cuts_count: 0,
  cuts_commission_amount: 0,
  sales_count: 0,
  sales_commission_amount: 0,
  advances_deducted: 0,
  total_paid: 0,
  payment_method: "Efectivo",
  payment_date: "2026-12-15",
  paid_by: "admin",
  voided_at: null,
  barbers: { name: "Juan" },
  ...over,
});

async function renderWith(rows: ReturnType<typeof payout>[]) {
  vi.mocked(getCommissionPayouts).mockResolvedValue(rows as never);
  render(<PayoutsHistoryTable barbers={[]} />);
  // Se dibujan las dos vistas: la tabla de escritorio y la lista mobile
  return await screen.findByRole("table");
}

beforeEach(() => vi.clearAllMocks());

describe("PayoutsHistoryTable: saldo inicial", () => {
  it("muestra la etiqueta y no permite anular en ninguna de las dos vistas", async () => {
    const table = await renderWith([payout({ is_opening_balance: true, paid_by: "migracion" })]);
    expect(within(table).getAllByText("Saldo inicial")).toHaveLength(1);
    expect(screen.getAllByText("Saldo inicial")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Anular" })).toBeNull();
    expect(screen.getAllByRole("button", { name: /WhatsApp/ })).toHaveLength(2);
  });

  it("una liquidación normal de $0 se puede anular", async () => {
    const table = await renderWith([payout({ is_opening_balance: false })]);
    expect(within(table).getAllByRole("button", { name: "Anular" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Anular" })).toHaveLength(2);
    expect(screen.queryByText("Saldo inicial")).toBeNull();
  });
});
