import type { ArcaInvoiceRecord } from "@/lib/types/Arca";
import { SOURCE_LABELS, DOC_TYPE_LABELS } from "./constants";
import { toArgentinaTime, todayInArgentina } from "@/lib/dates/argentina";

export function exportToCsv(invoices: ArcaInvoiceRecord[]) {
  const headers = [
    "Fecha",
    "Estado",
    "Total",
    "Cliente",
    "CAE",
    "Vto. CAE",
    "Nro.",
    "PV",
    "Origen",
    "Doc. Tipo",
    "Doc. Nro.",
  ];
  const rows = invoices.map((inv) => [
    inv.created_at ? toArgentinaTime(inv.created_at).toLocaleDateString("es-AR") : "-",
    inv.status,
    inv.total.toFixed(2),
    inv.customer_name ?? "Cons. Final",
    inv.cae ?? "-",
    inv.cae_due_date ?? "-",
    inv.voucher_number ?? "-",
    inv.point_of_sale ?? "-",
    inv.source_type ? SOURCE_LABELS[inv.source_type] ?? inv.source_type : "Manual",
    inv.doc_type ? DOC_TYPE_LABELS[inv.doc_type] ?? String(inv.doc_type) : "-",
    inv.doc_number ?? "-",
  ]);

  const csv = [headers, ...rows]
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `comprobantes_arca_${todayInArgentina()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
