import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { exportToCsv } from "@/components/admin/sections/facturas/utils";
import type { ArcaInvoiceRecord } from "@/lib/types/Arca";

const ZONES = ["UTC", "America/Argentina/Buenos_Aires", "Europe/Madrid", "Asia/Tokyo"];
const originalTz = process.env.TZ;

// Lunes 28/12/2026 a las 21:30 en Argentina
const MONDAY_NIGHT = "2026-12-29T00:30:00Z";

const invoice = {
  id: 1,
  created_at: MONDAY_NIGHT,
  status: "approved",
  total: 15000,
  customer_name: "Carla",
} as ArcaInvoiceRecord;

/** Ejecuta la descarga y devuelve el nombre del archivo y las filas del CSV. */
async function download(invoices: ArcaInvoiceRecord[]) {
  let blob: Blob | undefined;
  let fileName = "";
  vi.spyOn(URL, "createObjectURL").mockImplementation((value) => {
    blob = value as Blob;
    return "blob:csv";
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    fileName = this.download;
  });

  exportToCsv(invoices);

  return { fileName, rows: (await blob!.text()).split("\n") };
}

describe.each(ZONES)("exportToCsv con el equipo en %s", (zone) => {
  beforeEach(() => {
    process.env.TZ = zone;
    vi.setSystemTime(new Date(MONDAY_NIGHT));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  it("nombra el archivo con el día argentino", async () => {
    const { fileName } = await download([invoice]);
    expect(fileName).toBe("comprobantes_arca_2026-12-28.csv");
  });

  it("muestra el comprobante con la fecha argentina", async () => {
    const { rows } = await download([invoice]);
    expect(rows[1].split(",")[0]).toBe('"28/12/2026"');
  });
});
