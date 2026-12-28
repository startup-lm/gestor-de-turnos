import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";

describe("migración que quita la política abierta de turnos", () => {
  it("es solo el DROP POLICY IF EXISTS de esa política (se puede correr dos veces)", () => {
    const sql = fs
      .readFileSync(
        path.join(process.cwd(), "supabase/migrations/20261228000000_drop_open_appointments_policy.sql"),
        "utf-8"
      )
      .replace(/--.*$/gm, "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\s+/g, " ")
      .trim();

    expect(sql).toBe('DROP POLICY IF EXISTS "Allow all operations on appointments" ON public.appointments;');
  });
});
