/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as auth from "@/lib/api/auth";
import { supabaseAdmin } from "@/lib/supabase/supabaseAdmin";
import { POST as voidPayout } from "@/app/api/payouts/[id]/void/route";
import { POST as voidMovement } from "@/app/api/cash/movements/[id]/void/route";

vi.mock("@/lib/api/auth", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/supabase/supabaseAdmin", () => ({ supabaseAdmin: { from: vi.fn() } }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

function chain(result: unknown) {
  const q: Record<string, any> = {};
  for (const m of ["select", "eq", "is", "update"]) q[m] = vi.fn(() => q);
  q.maybeSingle = vi.fn(() => Promise.resolve(result));
  q.then = (resolve: (v: unknown) => unknown) => resolve({ data: null, error: null });
  return q;
}

const req = () => new Request("http://localhost/api/x", { method: "POST" });
const params = (id: number) => ({ params: Promise.resolve({ id: String(id) }) });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth.requireAdmin).mockResolvedValue({ email: "admin@test.com" } as any);
});

describe("Anular liquidación", () => {
  it("anula la liquidación, libera sus adelantos y anula su egreso", async () => {
    const q = chain({ data: { id: 3, voided_at: null }, error: null });
    vi.mocked(supabaseAdmin.from).mockReturnValue(q as any);

    const response = await voidPayout(req(), params(3));
    expect(response.status).toBe(200);
    expect(q.update).toHaveBeenCalledWith(expect.objectContaining({ voided_at: expect.any(String) }));
    expect(q.update).toHaveBeenCalledWith({ payout_id: null });
  });

  it("no anula dos veces", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValue(chain({ data: { id: 3, voided_at: "2026-11-01" }, error: null }) as any);
    expect((await voidPayout(req(), params(3))).status).toBe(409);
  });

  it("sin sesión de admin responde 401", async () => {
    vi.mocked(auth.requireAdmin).mockResolvedValueOnce(null);
    expect((await voidPayout(req(), params(3))).status).toBe(401);
    expect(supabaseAdmin.from).not.toHaveBeenCalled();
  });
});

describe("Anular movimiento de caja", () => {
  it("un pago de comisión se anula desde su liquidación", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValue(chain({ data: { id: 8, type: "commission_payout", voided_at: null }, error: null }) as any);
    expect((await voidMovement(req(), params(8))).status).toBe(409);
  });

  it("un adelanto ya descontado no se puede anular", async () => {
    vi.mocked(supabaseAdmin.from).mockReturnValue(chain({ data: { id: 8, type: "advance", voided_at: null, payout_id: 4 }, error: null }) as any);
    const response = await voidMovement(req(), params(8));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toMatch(/#4/);
  });

  it("anula un gasto", async () => {
    const q = chain({ data: { id: 8, type: "expense", voided_at: null, payout_id: null }, error: null });
    vi.mocked(supabaseAdmin.from).mockReturnValue(q as any);
    expect((await voidMovement(req(), params(8))).status).toBe(200);
    expect(q.update).toHaveBeenCalledWith({ voided_at: expect.any(String) });
  });
});

describe("Anular liquidación de saldo inicial", () => {
  it("responde 409 sin tocar nada", async () => {
    const q = chain({ data: { id: 3, voided_at: null, total_paid: 0, is_opening_balance: true }, error: null });
    vi.mocked(supabaseAdmin.from).mockReturnValue(q as any);

    const response = await voidPayout(req(), params(3));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe("El saldo inicial no se puede anular");
    expect(q.select).toHaveBeenCalledWith(expect.stringContaining("is_opening_balance"));
    expect(q.update).not.toHaveBeenCalled();
    expect(supabaseAdmin.from).toHaveBeenCalledTimes(1);
  });

  it("una liquidación normal de $0 se sigue pudiendo anular", async () => {
    const q = chain({ data: { id: 3, voided_at: null, total_paid: 0, is_opening_balance: false }, error: null });
    vi.mocked(supabaseAdmin.from).mockReturnValue(q as any);

    expect((await voidPayout(req(), params(3))).status).toBe(200);
    expect(q.update).toHaveBeenCalledWith({ payout_id: null });
  });
});

describe("Anular liquidación dividida", () => {
  const update = vi.fn();

  /** Simula la base: la liquidación, sus egresos y el estado de cada caja */
  function mockDb(payments: { shift_id: number }[], shifts: Record<number, string>, paymentsError: unknown = null) {
    vi.mocked(supabaseAdmin.from).mockImplementation(((table: string) => {
      const filters: Record<string, unknown> = {};
      let updating = false;
      const q: Record<string, any> = {};
      q.select = vi.fn(() => q);
      q.is = vi.fn(() => q);
      q.eq = vi.fn((column: string, value: unknown) => {
        filters[column] = value;
        return q;
      });
      q.update = vi.fn((values: unknown) => {
        updating = true;
        update(table, values);
        return q;
      });
      const read = () => ({ data: paymentsError ? null : payments, error: paymentsError });
      q.maybeSingle = vi.fn(async () => {
        if (table === "commission_payouts") return { data: { id: 3, voided_at: null }, error: null };
        if (table === "cash_shifts") return { data: { status: shifts[filters.id as number] }, error: null };
        const { data, error } = read();
        // Como la base: maybeSingle falla si hay más de una fila
        if (data && data.length > 1) return { data: null, error: { code: "PGRST116" } };
        return { data: data?.[0] ?? null, error };
      });
      q.then = (resolve: (v: unknown) => unknown) => resolve(updating ? { data: null, error: null } : read());
      return q;
    }) as any);
  }

  beforeEach(() => update.mockClear());

  it("con los dos egresos en cajas abiertas anula todo", async () => {
    mockDb([{ shift_id: 1 }, { shift_id: 2 }], { 1: "open", 2: "open" });

    const response = await voidPayout(req(), params(3));

    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith("commission_payouts", { voided_at: expect.any(String) });
    expect(update).toHaveBeenCalledWith("cash_movements", { voided_at: expect.any(String) });
  });

  it("si el segundo egreso es de una caja cerrada responde 409 sin cambiar nada", async () => {
    mockDb([{ shift_id: 1 }, { shift_id: 2 }], { 1: "open", 2: "closed" });

    const response = await voidPayout(req(), params(3));

    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe("Esto es de un cierre de caja ya hecho y no se puede modificar");
    expect(update).not.toHaveBeenCalled();
  });

  it("si falla la lectura de los egresos responde 500 sin cambiar nada", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockDb([], {}, { code: "50000", message: "db error" });

    const response = await voidPayout(req(), params(3));

    expect(response.status).toBe(500);
    expect(update).not.toHaveBeenCalled();
    vi.mocked(console.error).mockRestore();
  });
});
