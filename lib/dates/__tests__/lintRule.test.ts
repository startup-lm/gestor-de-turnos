// @vitest-environment node
import { describe, it, expect } from "vitest";
import { ESLint } from "eslint";

const UTC_DATE_MESSAGE =
  "toISOString() da la fecha en UTC: desde las 21:00 es la del día siguiente. Usá todayInArgentina() o formatLocalDate() de @/lib/dates/argentina.";
const SERVER_MESSAGE = "El servidor corre en UTC. Usá las funciones de @/lib/dates/argentina.";

const eslint = new ESLint();

/** Mensajes de error de la regla de fechas para un código en una ruta del repo. */
async function restricted(code: string, filePath: string) {
  const [result] = await eslint.lintText(`${code}\n`, { filePath });
  return result.messages
    .filter((m) => m.ruleId === "no-restricted-syntax" && m.severity === 2)
    .map((m) => m.message);
}

const utcDay = [
  "export const day = new Date().toISOString().slice(0, 10);",
  "export const day = new Date().toISOString().substring(0, 10);",
  'export const day = new Date().toISOString().split("T")[0];',
];

const serverOnly = [
  "getDate()",
  "getDay()",
  "getMonth()",
  "getFullYear()",
  "getHours()",
  "toLocaleDateString()",
  "toLocaleTimeString()",
].map((call) => `export const value = new Date().${call};`);

describe("regla de lint de fechas", { timeout: 30_000 }, () => {
  it.each(["lib/example.ts", "utils/example.ts", "components/Example.tsx", "app/api/example/route.ts"])(
    "rechaza en %s sacar el día de toISOString()",
    async (filePath) => {
      for (const code of utcDay) {
        expect(await restricted(code, filePath), code).toEqual([UTC_DATE_MESSAGE]);
      }
    }
  );

  it("rechaza en app/api los métodos que dependen de la zona del servidor", async () => {
    for (const code of serverOnly) {
      expect(await restricted(code, "app/api/example/route.ts"), code).toEqual([SERVER_MESSAGE]);
    }
  });

  it("permite esos métodos fuera de app/api", async () => {
    for (const code of serverOnly) {
      expect(await restricted(code, "components/Example.tsx"), code).toEqual([]);
    }
  });

  it.each([
    ["la hora de toISOString()", "export const time = new Date().toISOString().slice(11, 19);", "lib/appointments/example.ts"],
    ["el instante completo", "export const at = new Date().toISOString();", "app/api/example/route.ts"],
    ["partir un texto que ya es una fecha", 'export const day = "2026-12-28T10:00".split("T")[0];', "app/api/example/route.ts"],
    ["el módulo de fechas", utcDay[0], "lib/dates/argentina.ts"],
    ["una prueba", utcDay[0], "lib/__tests__/example.test.ts"],
    ["un e2e", utcDay[0], "e2e/example.ts"],
  ])("permite %s", async (_, code, filePath) => {
    expect(await restricted(code, filePath)).toEqual([]);
  });
});
