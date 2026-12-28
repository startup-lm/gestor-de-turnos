import { describe, it, expect } from "vitest";
import { allocateSplits, describeSplitMethods, sumSplits } from "@/lib/finance/payoutSplits";

const parts = (...amounts: number[]) =>
  amounts.map((amount, i) => ({ method: i === 0 ? "Efectivo" : "Mercado Pago", amount }));

describe("sumSplits", () => {
  it("suma los importes", () => {
    expect(sumSplits(parts(6000, 4000))).toBe(10000);
    expect(sumSplits([])).toBe(0);
  });
});

describe("allocateSplits", () => {
  it.each([
    [[6000, 4000], 10000, [6000, 4000]],
    [[6000, 4001], 10000.5, [6000, 4000.5]],
    [[6000, 4000], 10000.4, [6000, 4000.4]],
  ])("reparte %j sobre un total de %d", (amounts, total, expected) => {
    expect(allocateSplits(parts(...amounts), total)).toEqual(parts(...expected));
  });

  it.each([
    [[6000, 3999], 10000],
    [[6000, 4001], 10000],
  ])("devuelve null si %j no cierra con %d", (amounts, total) => {
    expect(allocateSplits(parts(...amounts), total)).toBeNull();
  });

  it("devuelve null con total 0, total negativo o lista vacía", () => {
    expect(allocateSplits(parts(0, 0), 0)).toBeNull();
    expect(allocateSplits(parts(-1), -1)).toBeNull();
    expect(allocateSplits([], 10000)).toBeNull();
    // Math.round(0.4) es 0: sin la regla de lista vacía esto "cerraría"
    expect(allocateSplits([], 0.4)).toBeNull();
  });

  it("no muta la entrada y conserva la referencia de cada parte", () => {
    const input = [
      { method: "Efectivo", amount: 6000, reference_code: null },
      { method: "Mercado Pago", amount: 4001, reference_code: "OP-1" },
    ];
    const copy = structuredClone(input);

    const result = allocateSplits(input, 10000.5);

    expect(input).toEqual(copy);
    expect(result).not.toBe(input);
    expect(result).toEqual([
      { method: "Efectivo", amount: 6000, reference_code: null },
      { method: "Mercado Pago", amount: 4000.5, reference_code: "OP-1" },
    ]);
  });
});

describe("describeSplitMethods", () => {
  it("une los medios con +", () => {
    expect(describeSplitMethods([{ method: "Efectivo" }, { method: "Mercado Pago" }])).toBe(
      "Efectivo + Mercado Pago"
    );
  });
});
