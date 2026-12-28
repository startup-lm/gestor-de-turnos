import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getBusinessOpenStatus } from "@/utils/businessHours";
import { GlobalHours } from "@/lib/types/BusinessHours";

const ZONES = ["UTC", "America/Argentina/Buenos_Aires", "Europe/Madrid", "Asia/Tokyo"];
const originalTz = process.env.TZ;

// Abre de 09:00 a 22:00 y cierra los domingos
const hours = { open_time: "09:00", close_time: "22:00", closed_days: [0] } as GlobalHours;

describe.each(ZONES)("getBusinessOpenStatus con el equipo en %s", (zone) => {
  beforeEach(() => {
    process.env.TZ = zone;
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  it.each([
    ["el lunes a las 21:30", "2026-12-29T00:30:00Z", true],
    ["el lunes a las 22:30", "2026-12-29T01:30:00Z", false],
    ["el lunes a las 07:00", "2026-12-28T10:00:00Z", false],
  ])("sin pasar fecha usa la hora argentina: %s", (_, instant, isOpen) => {
    vi.setSystemTime(new Date(instant));
    expect(getBusinessOpenStatus(hours).isOpen).toBe(isOpen);
  });

  it("con una fecha explícita usa sus componentes locales", () => {
    expect(getBusinessOpenStatus(hours, new Date(2026, 11, 28, 21, 30)).isOpen).toBe(true);
    expect(getBusinessOpenStatus(hours, new Date(2026, 11, 27, 12, 0)).isOpen).toBe(false);
  });
});
