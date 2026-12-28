import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import LiquidationPanel from "@/components/finanzas/LiquidationPanel";
import { createCommissionPayout, getPayoutPreview } from "@/lib/repository/cash";

const business = vi.hoisted(() => ({ methods: ["Efectivo", "Mercado Pago"] as string[] }));

vi.mock("@/lib/repository/cash", () => ({ createCommissionPayout: vi.fn(), getPayoutPreview: vi.fn() }));
vi.mock("@/lib/context/BusinessContext", () => ({
  useBusinessContext: () => ({
    businessSettings: { payment_methods: business.methods },
    isEnabled: () => true,
  }),
}));
vi.mock("@/lib/store/useToastStore", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const barbers = [{ id: 2, name: "Martín", active: true }] as never;

const advance = (amount: number) => ({
  id: 5,
  amount,
  type: "advance",
  description: "Adelanto",
  payment_method: "Efectivo",
  created_at: "2026-12-01T15:00:00Z",
});

/** Comisión de cortes 10000, sin ventas; los adelantos vienen tildados */
function mockPreview(advances: ReturnType<typeof advance>[] = []) {
  vi.mocked(getPayoutPreview).mockResolvedValue({
    success: true,
    data: {
      barber: { id: 2, name: "Martín", commission: 0.5, sale_commission: 0.1, active: true },
      cuts: { count: 2, revenue: 20000, commission: 10000, lateCount: 0, ids: [11, 12] },
      sales: { count: 0, revenue: 0, commission: 0, lateCount: 0, ids: [] },
      advances,
    },
  } as never);
}

const confirmButton = () => screen.getByRole("button", { name: "Confirmar liquidación" });
const splitButton = () => screen.getByRole("button", { name: "Dividir el pago" });
const singleButton = () => screen.getByRole("button", { name: "Usar un solo medio" });
const amountInput = (method: string) => screen.getByLabelText(`Importe en ${method}`) as HTMLInputElement;
const referenceInput = (method: string) =>
  screen.queryByLabelText(`Nº de operación en ${method} (opcional)`) as HTMLInputElement | null;
const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
const status = () => screen.getByRole("status");
const payload = () => vi.mocked(createCommissionPayout).mock.calls[0][0] as unknown as Record<string, unknown>;

async function renderPanel(advances: ReturnType<typeof advance>[] = []) {
  mockPreview(advances);
  render(<LiquidationPanel barbers={barbers} onClose={vi.fn()} onSuccess={vi.fn()} />);
  await waitFor(() => expect(confirmButton()).toBeEnabled());
}

async function confirm() {
  fireEvent.click(confirmButton());
  await waitFor(() => expect(createCommissionPayout).toHaveBeenCalledTimes(1));
}

const savedPayout = (over: Record<string, unknown> = {}) => ({
  id: 33,
  barber_id: 2,
  period_start: "2026-12-01",
  period_end: "2026-12-15",
  cuts_count: 2,
  cuts_commission_amount: 10000,
  sales_count: 0,
  sales_commission_amount: 0,
  advances_deducted: 0,
  total_paid: 10000,
  payment_method: "Efectivo",
  payment_date: "2026-12-15",
  reference_code: null,
  paid_by: "admin",
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  business.methods = ["Efectivo", "Mercado Pago"];
  vi.mocked(createCommissionPayout).mockResolvedValue({ success: true, id: 33, payout: savedPayout() } as never);
});

describe("LiquidationPanel: modo simple", () => {
  it("envía un solo medio con su referencia y muestra el recibo de siempre", async () => {
    vi.mocked(createCommissionPayout).mockResolvedValue({
      success: true,
      id: 33,
      payout: savedPayout({ payment_method: "Mercado Pago", reference_code: "OP-5" }),
    } as never);
    await renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Mercado Pago" }));
    type(screen.getByLabelText("Nº de operación o referencia (opcional)"), "OP-5");
    await confirm();

    expect(payload()).toMatchObject({ barber_id: 2, payment_method: "Mercado Pago", reference_code: "OP-5" });
    expect(payload().payment_splits).toBeUndefined();
    expect(await screen.findByText("Medio de pago:")).toBeInTheDocument();
    expect(screen.queryByText("Medios de pago:")).toBeNull();
  });
});

describe("LiquidationPanel: pago dividido", () => {
  it("muestra una fila vacía por medio, en el orden configurado", async () => {
    business.methods = ["Mercado Pago", "Efectivo"];
    await renderPanel();
    fireEvent.click(splitButton());

    const inputs = screen.getAllByLabelText(/^Importe en /);
    expect(inputs).toEqual([amountInput("Mercado Pago"), amountInput("Efectivo")]);
    for (const input of inputs) {
      expect(input).toHaveValue("");
      expect(input).toHaveAttribute("type", "text");
      expect(input).toHaveAttribute("inputmode", "numeric");
      expect(input).toHaveAttribute("placeholder", "0");
    }
    expect(screen.queryByRole("button", { name: "Efectivo" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Mercado Pago" })).toBeNull();
    expect(singleButton()).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();
  });

  it.each([
    ["3999", /^Asignado \$9\.999 de \$10\.000 · faltan \$1$/],
    ["4001", /^Asignado \$10\.001 de \$10\.000 · sobran \$1$/],
  ])("con 6000 + %s no deja confirmar y dice la diferencia", async (second, message) => {
    await renderPanel();
    fireEvent.click(splitButton());
    type(amountInput("Efectivo"), "6000");
    type(amountInput("Mercado Pago"), second);

    expect(status()).toHaveTextContent(message);
    expect(confirmButton()).toBeDisabled();
  });

  it("cuando cierra envía payment_splits sin payment_method ni referencia general", async () => {
    await renderPanel();
    fireEvent.click(splitButton());
    type(amountInput("Efectivo"), "6000");
    type(amountInput("Mercado Pago"), "4000");

    expect(status()).toHaveTextContent(/^Asignado \$10\.000 de \$10\.000$/);
    expect(confirmButton()).toBeEnabled();
    await confirm();

    expect(payload()).toMatchObject({ barber_id: 2, advance_ids: [] });
    expect(payload().payment_method).toBeUndefined();
    expect(payload().reference_code).toBeUndefined();
    expect(payload().payment_splits).toStrictEqual([
      { method: "Efectivo", amount: 6000 },
      { method: "Mercado Pago", amount: 4000 },
    ]);
  });

  it("la referencia se pide solo en medios que no son Efectivo con importe, y va recortada", async () => {
    business.methods = ["Efectivo", "Mercado Pago", "Transferencia"];
    await renderPanel();
    fireEvent.click(splitButton());

    expect(referenceInput("Mercado Pago")).toBeNull();
    type(amountInput("Efectivo"), "6000");
    type(amountInput("Mercado Pago"), "4000");
    type(amountInput("Transferencia"), "0");

    expect(referenceInput("Efectivo")).toBeNull();
    expect(referenceInput("Transferencia")).toBeNull();
    expect(referenceInput("Mercado Pago")).toHaveAttribute("maxlength", "100");
    type(referenceInput("Mercado Pago")!, "  OP-1  ");
    await confirm();

    expect(payload().payment_splits).toStrictEqual([
      { method: "Efectivo", amount: 6000 },
      { method: "Mercado Pago", amount: 4000, reference_code: "OP-1" },
    ]);
  });

  it("los importes aceptan solo dígitos", async () => {
    await renderPanel();
    fireEvent.click(splitButton());
    type(amountInput("Efectivo"), "6.000a");

    expect(amountInput("Efectivo")).toHaveValue("6000");
    expect(status()).toHaveTextContent(/^Asignado \$6\.000 de \$10\.000 · faltan \$4\.000$/);
  });

  it("compara contra el total redondeado cuando hay centavos", async () => {
    await renderPanel([advance(999.6)]);
    fireEvent.click(splitButton());
    type(amountInput("Efectivo"), "6000");
    type(amountInput("Mercado Pago"), "3000");

    expect(status()).toHaveTextContent(/^Asignado \$9\.000 de \$9\.000$/);
    expect(confirmButton()).toBeEnabled();
  });

  it("al destildar un adelanto conserva los importes y muestra la diferencia", async () => {
    await renderPanel([advance(2000)]);
    fireEvent.click(splitButton());
    type(amountInput("Efectivo"), "5000");
    type(amountInput("Mercado Pago"), "3000");
    expect(confirmButton()).toBeEnabled();

    fireEvent.click(screen.getByRole("checkbox"));

    expect(amountInput("Efectivo")).toHaveValue("5000");
    expect(amountInput("Mercado Pago")).toHaveValue("3000");
    expect(status()).toHaveTextContent(/^Asignado \$8\.000 de \$10\.000 · faltan \$2\.000$/);
    expect(confirmButton()).toBeDisabled();
  });

  it("si el total baja a 0 vuelve al modo simple, y al subir reaparecen los importes", async () => {
    await renderPanel([advance(10000)]);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(splitButton());
    type(amountInput("Efectivo"), "6000");
    type(amountInput("Mercado Pago"), "4000");

    fireEvent.click(screen.getByRole("checkbox"));

    expect(screen.queryByLabelText("Importe en Efectivo")).toBeNull();
    expect(screen.queryByRole("button", { name: "Dividir el pago" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Usar un solo medio" })).toBeNull();
    expect(screen.getByRole("button", { name: "Efectivo" })).toBeInTheDocument();
    expect(confirmButton()).toBeEnabled();

    fireEvent.click(screen.getByRole("checkbox"));

    expect(amountInput("Efectivo")).toHaveValue("6000");
    expect(amountInput("Mercado Pago")).toHaveValue("4000");
  });

  it("con el total en 0 se envía como pago simple aunque se hubiera dividido", async () => {
    await renderPanel([advance(10000)]);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(splitButton());
    type(amountInput("Efectivo"), "6000");
    type(amountInput("Mercado Pago"), "4000");
    fireEvent.click(screen.getByRole("checkbox"));
    await confirm();

    expect(payload()).toMatchObject({ payment_method: "Efectivo", advance_ids: [5] });
    expect(payload().payment_splits).toBeUndefined();
  });

  it("un solo medio con todo el total se envía como pago simple, con la referencia de su fila", async () => {
    await renderPanel();
    fireEvent.click(splitButton());
    type(amountInput("Mercado Pago"), "10000");
    type(referenceInput("Mercado Pago")!, "  OP-9  ");
    await confirm();

    expect(payload()).toMatchObject({ payment_method: "Mercado Pago", reference_code: "OP-9" });
    expect(payload().payment_splits).toBeUndefined();
  });

  it("al enviar un solo medio no usa la referencia del modo simple", async () => {
    await renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Mercado Pago" }));
    type(screen.getByLabelText("Nº de operación o referencia (opcional)"), "SIMPLE");
    fireEvent.click(splitButton());
    type(amountInput("Efectivo"), "10000");
    await confirm();

    expect(payload().payment_method).toBe("Efectivo");
    expect(payload().reference_code).toBeUndefined();
    expect(payload().payment_splits).toBeUndefined();
  });

  it("volver a un solo medio descarta los importes y conserva el medio y la referencia simples", async () => {
    await renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Mercado Pago" }));
    type(screen.getByLabelText("Nº de operación o referencia (opcional)"), "SIMPLE");
    fireEvent.click(splitButton());
    type(amountInput("Efectivo"), "6000");
    type(amountInput("Mercado Pago"), "3000");
    type(referenceInput("Mercado Pago")!, "PARTE");

    fireEvent.click(singleButton());

    expect(screen.queryByLabelText("Importe en Efectivo")).toBeNull();
    expect(screen.getByLabelText("Nº de operación o referencia (opcional)")).toHaveValue("SIMPLE");
    expect(confirmButton()).toBeEnabled();

    fireEvent.click(splitButton());
    expect(amountInput("Efectivo")).toHaveValue("");
    expect(amountInput("Mercado Pago")).toHaveValue("");
    type(amountInput("Mercado Pago"), "3000");
    expect(referenceInput("Mercado Pago")).toHaveValue("");

    fireEvent.click(singleButton());
    await confirm();
    expect(payload()).toMatchObject({ payment_method: "Mercado Pago", reference_code: "SIMPLE" });
    expect(payload().payment_splits).toBeUndefined();
  });

  it("no ofrece dividir con un solo medio configurado", async () => {
    business.methods = ["Efectivo"];
    await renderPanel();

    expect(screen.queryByRole("button", { name: "Dividir el pago" })).toBeNull();
  });

  it.each([
    [10000, false],
    [9999, false],
    [9998, true],
  ])("con un adelanto de %d, ofrece dividir: %s", async (amount, offered) => {
    await renderPanel([advance(amount)]);

    expect(screen.queryByRole("button", { name: "Dividir el pago" }) !== null).toBe(offered);
  });

  it("el recibo lista cada medio con su importe y referencia", async () => {
    vi.mocked(createCommissionPayout).mockResolvedValue({
      success: true,
      id: 33,
      payout: savedPayout({
        payment_method: "Efectivo + Mercado Pago",
        payment_splits: [
          { method: "Efectivo", amount: 6000, reference_code: null },
          { method: "Mercado Pago", amount: 4000, reference_code: "OP-1" },
        ],
      }),
    } as never);
    await renderPanel();
    fireEvent.click(splitButton());
    type(amountInput("Efectivo"), "6000");
    type(amountInput("Mercado Pago"), "4000");
    await confirm();

    expect(await screen.findByText("Medios de pago:")).toBeInTheDocument();
    expect(screen.queryByText("Medio de pago:")).toBeNull();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText("Efectivo: $6.000")).toBeInTheDocument();
    expect(within(items[0]).queryByText(/Ref\./)).toBeNull();
    expect(within(items[1]).getByText("Mercado Pago: $4.000")).toBeInTheDocument();
    expect(within(items[1]).getByText("Ref. OP-1")).toBeInTheDocument();
  });

  it("el botón y los campos tienen área táctil y no ensanchan la pantalla", async () => {
    await renderPanel();
    expect(splitButton()).toHaveClass("min-h-[44px]");
    fireEvent.click(splitButton());
    expect(singleButton()).toHaveClass("min-h-[44px]");
    type(amountInput("Mercado Pago"), "4000");

    for (const input of [amountInput("Efectivo"), amountInput("Mercado Pago"), referenceInput("Mercado Pago")!]) {
      expect(input).toHaveClass("min-h-[44px]", "min-w-0");
      // La fila que contiene el campo también puede achicarse
      expect(input.parentElement?.closest(".min-w-0")).toBeTruthy();
    }
  });
});
