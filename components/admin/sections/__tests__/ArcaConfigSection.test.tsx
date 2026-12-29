import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import ArcaConfigSection from "@/components/admin/sections/ArcaConfigSection";
import { getArcaConfig, getArcaStatus, updateArcaConfig } from "@/lib/repository/arca";

vi.mock("@/lib/repository/arca", () => ({
  getArcaConfig: vi.fn(),
  getArcaStatus: vi.fn(),
  testArcaConnection: vi.fn(),
  updateArcaConfig: vi.fn(),
}));
vi.mock("@/lib/store/useToastStore", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const CONFIG = {
  environment: "prod" as const,
  cuit: "20123456789",
  point_of_sale: 2,
  legal_name: "Barbería Central",
  fiscal_address: "San Martín 456",
  gross_income: "901",
  activity_start_date: "2023-01-15",
  wsaa_url: null,
  wsfe_url: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getArcaConfig).mockResolvedValue({ ...CONFIG, has_cert: true, has_key: true });
  vi.mocked(getArcaStatus).mockResolvedValue({
    environment: "prod",
    ready: true,
    cuit: CONFIG.cuit,
    point_of_sale: CONFIG.point_of_sale,
    has_cert: true,
    has_key: true,
    cert_expires_at: null,
    wsaa_url: null,
    wsfe_url: null,
  });
  vi.mocked(updateArcaConfig).mockResolvedValue({ ...CONFIG, has_cert: true, has_key: true });
});

async function renderSection() {
  // Caché propia: useFetchOnce comparte la de SWR entre pruebas
  render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <ArcaConfigSection />
    </SWRConfig>
  );
  await screen.findByText("Configuración ARCA");
  await screen.findByDisplayValue(CONFIG.cuit);
}

describe("ArcaConfigSection: entorno de ARCA", () => {
  it("no muestra el entorno de facturación ni ningún desplegable", async () => {
    await renderSection();

    expect(screen.queryByText(/Entorno de facturación/)).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("carga los demás campos y los guarda sin mandar el entorno", async () => {
    await renderSection();

    expect(screen.getByPlaceholderText("20xxxxxxxx9")).toHaveValue("20123456789");
    expect(screen.getByPlaceholderText("1")).toHaveValue("2");
    expect(screen.getByDisplayValue("Barbería Central")).toBeInTheDocument();
    expect(screen.getByDisplayValue("San Martín 456")).toBeInTheDocument();
    expect(screen.getByDisplayValue("901")).toBeInTheDocument();
    expect(screen.getByDisplayValue("2023-01-15")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("20xxxxxxxx9"), { target: { value: "27123456780" } });
    const save = screen.getByRole("button", { name: "Guardar cambios" });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(updateArcaConfig).toHaveBeenCalled());

    expect(vi.mocked(updateArcaConfig).mock.calls[0][0]).toStrictEqual({
      cuit: "27123456780",
      pointOfSale: 2,
      wsaaUrl: null,
      wsfeUrl: null,
      legalName: "Barbería Central",
      fiscalAddress: "San Martín 456",
      grossIncome: "901",
      activityStartDate: "2023-01-15",
    });
  });
});
