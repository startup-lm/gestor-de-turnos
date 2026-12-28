/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { formats } from "@/components/calendar/CalendarFormats";

const at = (h: number, m: number) => new Date(2026, 11, 28, h, m);
const call = (key: string, arg: unknown): string => {
  const fn = (formats as Record<string, any>)[key];
  expect(typeof fn, key).toBe("function");
  return fn(arg);
};

describe("formatos de hora del calendario en 24 h", () => {
  it.each(["timeGutterFormat", "agendaTimeFormat"])("%s muestra HH:mm", (key) => {
    expect(call(key, at(9, 5))).toBe("09:05");
    expect(call(key, at(13, 0))).toBe("13:00");
    expect(call(key, at(14, 30))).toBe("14:30");
  });

  it.each(["eventTimeRangeFormat", "selectRangeFormat", "agendaTimeRangeFormat"])(
    "%s muestra el rango con guion medio",
    (key) => {
      expect(call(key, { start: at(13, 0), end: at(14, 30) })).toBe("13:00 \u2013 14:30");
      expect(call(key, { start: at(9, 5), end: at(13, 0) })).toBe("09:05 \u2013 13:00");
    }
  );

  it("eventTimeRangeStartFormat muestra solo el inicio", () => {
    expect(call("eventTimeRangeStartFormat", { start: at(13, 0), end: at(14, 30) })).toBe("13:00 \u2013 ");
  });

  it("eventTimeRangeEndFormat muestra solo el fin", () => {
    expect(call("eventTimeRangeEndFormat", { start: at(13, 0), end: at(14, 30) })).toBe(" \u2013 14:30");
  });
});

describe("título de la semana", () => {
  const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

  it("nombra una sola vez el mes si la semana no cambia de mes", () => {
    expect(call("dayRangeHeaderFormat", { start: day(2026, 12, 7), end: day(2026, 12, 13) })).toBe(
      "Semana del 7 al 13 de diciembre"
    );
  });

  it("nombra los dos meses si la semana cruza el fin de año", () => {
    expect(call("dayRangeHeaderFormat", { start: day(2026, 12, 28), end: day(2027, 1, 3) })).toBe(
      "Semana del 28 de diciembre al 3 de enero"
    );
  });

  it("nombra los dos meses si la semana cambia de mes dentro del año", () => {
    expect(call("dayRangeHeaderFormat", { start: day(2026, 11, 30), end: day(2026, 12, 6) })).toBe(
      "Semana del 30 de noviembre al 6 de diciembre"
    );
  });
});
