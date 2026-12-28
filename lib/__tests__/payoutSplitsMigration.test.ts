import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";

describe("migración de pago dividido en liquidaciones", () => {
  const read = () =>
    fs
      .readFileSync(
        path.join(process.cwd(), "supabase/migrations/20261228000001_payout_payment_splits.sql"),
        "utf-8"
      )
      .replace(/--.*$/gm, "")
      .replace(/\s+/g, " ");

  const signature = "public\\.register_commission_payout\\(JSONB, BIGINT\\[\\], BIGINT\\[\\], BIGINT\\[\\], JSONB\\)";

  it("agrega payment_splits nullable y de forma idempotente", () => {
    expect(read()).toMatch(
      /ALTER TABLE public\.commission_payouts ADD COLUMN IF NOT EXISTS payment_splits JSONB NULL ?;/i
    );
  });

  it("no contiene operaciones destructivas DROP ni RENAME", () => {
    expect(read().toUpperCase()).not.toContain("DROP");
    expect(read().toUpperCase()).not.toContain("RENAME");
  });

  it("reemplaza el RPC y guarda payment_splits", () => {
    expect(read()).toMatch(/CREATE OR REPLACE FUNCTION public\.register_commission_payout/i);
    expect(read()).toContain("p_payout->'payment_splits'");
  });

  it("p_movement acepta una lista o un objeto", () => {
    expect(read()).toMatch(/jsonb_typeof\(p_movement\) = 'array'/i);
    expect(read()).toMatch(/jsonb_build_array\(p_movement\)/i);
    expect(read()).toMatch(/jsonb_array_elements\(v_movements\)/i);
  });

  it("corta con PAYOUT_SPLIT_MISMATCH si los egresos no suman lo pagado", () => {
    expect(read()).toMatch(/RAISE EXCEPTION 'PAYOUT_SPLIT_MISMATCH'/i);
  });

  it("conserva los permisos: solo service_role ejecuta el RPC", () => {
    expect(read()).toMatch(
      new RegExp(`REVOKE ALL ON FUNCTION ${signature} FROM PUBLIC, anon, authenticated ?;`, "i")
    );
    expect(read()).toMatch(new RegExp(`GRANT EXECUTE ON FUNCTION ${signature} TO service_role ?;`, "i"));
  });
});
