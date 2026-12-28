import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  currentWeekDayRange,
  formatLocalDate,
  nowInArgentina,
  toArgentinaTime,
} from "@/lib/dates/argentina";
import { getPresetRange } from "@/lib/dates/presets";

const ZONES = ["UTC", "America/Argentina/Buenos_Aires", "Europe/Madrid", "Asia/Tokyo"];
const originalTz = process.env.TZ;

const parts = (d: Date) => ({
  year: d.getFullYear(),
  month: d.getMonth() + 1,
  day: d.getDate(),
  weekDay: d.getDay(),
  hours: d.getHours(),
  minutes: d.getMinutes(),
  seconds: d.getSeconds(),
});

// Lunes 28/12/2026 a las 21:30 en Argentina
const MONDAY_NIGHT = "2026-12-29T00:30:00Z";
const MONDAY_NIGHT_PARTS = { year: 2026, month: 12, day: 28, weekDay: 1, hours: 21, minutes: 30, seconds: 0 };

describe.each(ZONES)("hora argentina con el equipo en %s", (zone) => {
  beforeEach(() => {
    process.env.TZ = zone;
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  it.each([
    ["texto ISO", () => MONDAY_NIGHT],
    ["número", () => Date.parse(MONDAY_NIGHT)],
    ["Date", () => new Date(MONDAY_NIGHT)],
  ])("toArgentinaTime recibe un instante como %s", (_, value) => {
    expect(parts(toArgentinaTime(value()))).toEqual(MONDAY_NIGHT_PARTS);
  });

  it("toArgentinaTime con un valor inválido devuelve un Date inválido sin lanzar", () => {
    const result = toArgentinaTime("no es una fecha");
    expect(result).toBeInstanceOf(Date);
    expect(Number.isNaN(result.getTime())).toBe(true);
  });

  it("nowInArgentina da la fecha y la hora del local", () => {
    vi.setSystemTime(new Date(MONDAY_NIGHT));
    expect(parts(nowInArgentina())).toEqual(MONDAY_NIGHT_PARTS);
    expect(parts(nowInArgentina(new Date("2027-01-01T01:00:00Z")))).toEqual({
      year: 2026, month: 12, day: 31, weekDay: 4, hours: 22, minutes: 0, seconds: 0,
    });
  });

  describe("a las 22:00 del 31/12, sin pasar fecha", () => {
    beforeEach(() => {
      vi.setSystemTime(new Date("2027-01-01T01:00:00Z"));
    });

    const days = ({ start, end }: { start: Date; end: Date }) => [formatLocalDate(start), formatLocalDate(end)];

    it("el preset de hoy es el 31/12", () => {
      expect(days(getPresetRange("today"))).toEqual(["2026-12-31", "2026-12-31"]);
    });

    it("el preset del mes va del 1/12 al 31/12", () => {
      expect(days(getPresetRange("month"))).toEqual(["2026-12-01", "2026-12-31"]);
    });

    it("la semana en curso va del 28/12 al 3/1", () => {
      expect(currentWeekDayRange()).toEqual({ start: "2026-12-28", end: "2027-01-03" });
    });
  });

  describe("el domingo 27/12 a las 22:00, sin pasar fecha", () => {
    beforeEach(() => {
      vi.setSystemTime(new Date("2026-12-28T01:00:00Z"));
    });

    it("la semana en curso va del 21/12 al 27/12", () => {
      expect(currentWeekDayRange()).toEqual({ start: "2026-12-21", end: "2026-12-27" });
    });

    it("el preset de la semana va del 21/12 al 27/12", () => {
      const { start, end } = getPresetRange("week");
      expect([formatLocalDate(start), formatLocalDate(end)]).toEqual(["2026-12-21", "2026-12-27"]);
    });
  });
});
