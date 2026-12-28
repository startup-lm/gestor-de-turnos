import { PayoutSplit } from "@/lib/types/cash";

export function sumSplits(splits: { amount: number }[]): number {
  return splits.reduce((sum, s) => sum + s.amount, 0);
}

/**
 * Reparte el total entre los medios. Los importes se cargan en pesos enteros: tienen que sumar
 * el total redondeado, y los centavos se ajustan en la última parte. Null si no cierra.
 */
export function allocateSplits(splits: PayoutSplit[], total: number): PayoutSplit[] | null {
  if (total <= 0 || splits.length === 0 || sumSplits(splits) !== Math.round(total)) return null;
  const rest = sumSplits(splits.slice(0, -1));
  return splits.map((split, i) =>
    i === splits.length - 1 ? { ...split, amount: Math.round((total - rest) * 100) / 100 } : { ...split }
  );
}

/** Resumen de los medios usados, ej.: «Efectivo + Mercado Pago» */
export function describeSplitMethods(splits: { method: string }[]): string {
  return splits.map((s) => s.method).join(" + ");
}
