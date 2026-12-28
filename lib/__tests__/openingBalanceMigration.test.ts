import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";

describe("migración de portada y saldo inicial", () => {
  const read = () =>
    fs
      .readFileSync(
        path.join(process.cwd(), "supabase/migrations/20261227000000_hero_photo_and_opening_balance.sql"),
        "utf-8"
      )
      .replace(/--.*$/gm, "")
      .replace(/\s+/g, " ");

  it("agrega hero_photo de forma idempotente", () => {
    expect(read()).toMatch(
      /ALTER TABLE public\.business_settings ADD COLUMN IF NOT EXISTS hero_photo TEXT NULL ?;/i
    );
  });

  it("agrega is_opening_balance en falso por defecto", () => {
    expect(read()).toMatch(
      /ALTER TABLE public\.commission_payouts ADD COLUMN IF NOT EXISTS is_opening_balance BOOLEAN NOT NULL DEFAULT false ?;/i
    );
  });

  it("marca solo las filas base de la migración de historial", () => {
    const update = read().match(/UPDATE public\.commission_payouts [^;]*;/i)?.[0] ?? "";
    expect(update).toContain("SET is_opening_balance = true");
    expect(update).toContain("paid_by = 'migracion'");
    expect(update).toContain("total_paid = 0");
    expect(update).toContain("receipt_notes = 'Historial anterior a la migración: ya pagado por fuera del sistema'");
  });

  it("no contiene operaciones destructivas DROP ni RENAME", () => {
    expect(read().toUpperCase()).not.toContain("DROP");
    expect(read().toUpperCase()).not.toContain("RENAME");
  });
});
