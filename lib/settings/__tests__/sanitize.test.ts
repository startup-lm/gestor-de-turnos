import { describe, it, expect, vi, afterEach } from "vitest";
import { applyPlanToSettings, toEditableSettingsPayload, toPublicBusinessSettings } from "@/lib/settings/sanitize";

describe("toPublicBusinessSettings", () => {
  it("quita la API key de Google antes de enviar al navegador", () => {
    const result = toPublicBusinessSettings({
      slot_step_minutes: 30,
      google_reviews: { place_id: "abc", api_key: "SECRETA" },
    });
    expect(result.google_reviews).toEqual({ place_id: "abc" });
  });

  it("no rompe si no hay configuración de reseñas", () => {
    const settings = {
      slot_step_minutes: 30 as const,
      plan: "premium" as const,
      payment_methods: ["Efectivo", "Mercado Pago"],
    };
    expect(toPublicBusinessSettings(settings)).toEqual(settings);
  });
});

describe("applyPlanToSettings", () => {
  it("sin criterios de turno en el plan, la asignación vuelve a aleatoria", () => {
    const result = applyPlanToSettings({ plan: "basic", assignment_criteria: "balanced" });
    expect(result.assignment_criteria).toBe("random");
  });

  it("premium conserva el criterio de asignación elegido", () => {
    const result = applyPlanToSettings({ plan: "premium", assignment_criteria: "balanced" });
    expect(result.assignment_criteria).toBe("balanced");
  });

  it("basic usa los medios de cobro por defecto", () => {
    const result = applyPlanToSettings({ plan: "basic", payment_methods: ["Transferencia"] });
    expect(result.payment_methods).toEqual(["Efectivo", "Mercado Pago"]);
  });

  it("standard conserva todos los medios de cobro configurados (sin límite)", () => {
    const result = applyPlanToSettings({ plan: "standard", payment_methods: ["A", "B", "C", "D"] });
    expect(result.payment_methods).toEqual(["A", "B", "C", "D"]);
  });

  it("premium conserva todos los medios de cobro configurados (sin límite)", () => {
    const result = applyPlanToSettings({ plan: "premium", payment_methods: ["A", "B", "C", "D", "E"] });
    expect(result.payment_methods).toEqual(["A", "B", "C", "D", "E"]);
  });

  it("un override en false apaga los medios de cobro configurables aunque el plan los incluya", () => {
    const result = applyPlanToSettings({
      plan: "standard",
      features: { custom_payment_methods: false },
      payment_methods: ["Transferencia"],
    });
    expect(result.payment_methods).toEqual(["Efectivo", "Mercado Pago"]);
  });

  it("un override de features habilita la personalización aunque el plan no la incluya", () => {
    const result = applyPlanToSettings({
      plan: "basic",
      features: { booking_rules: true },
      assignment_criteria: "prioritize_admin",
    });
    expect(result.assignment_criteria).toBe("prioritize_admin");
  });
});

describe("toEditableSettingsPayload", () => {
  it("el admin del local no puede cambiar su plan ni activarse features", () => {
    const result = toEditableSettingsPayload({
      business_name: "Mi local",
      plan: "premium",
      features: { arca: true },
      id: 99,
    });
    expect(result).toEqual({ business_name: "Mi local" });
  });

  it("descarta rating, reviews y api_key si vienen en el payload", () => {
    const result = toEditableSettingsPayload({
      google_reviews: {
        place_id: "abc",
        api_key: "x",
        rating: 5,
        reviews: [{ id: "1", text: "Buena" }],
      },
    });
    expect(result.google_reviews).toEqual({ place_id: "abc", hidden_review_ids: [] });
  });

  it("filtra elementos no strings en hidden_review_ids", () => {
    const result = toEditableSettingsPayload({
      google_reviews: {
        place_id: "abc",
        hidden_review_ids: ["a", 3 as unknown as string],
      },
    });
    expect(result.google_reviews).toEqual({
      place_id: "abc",
      hidden_review_ids: ["a"],
    });
  });

  it("limita hidden_review_ids a un maximo de 50 elementos", () => {
    const sixtyIds = Array.from({ length: 60 }, (_, i) => `id-${i}`);
    const result = toEditableSettingsPayload({
      google_reviews: {
        place_id: "abc",
        hidden_review_ids: sixtyIds,
      },
    });
    const reviewsConfig = result.google_reviews as { hidden_review_ids: string[] };
    expect(reviewsConfig.hidden_review_ids).toHaveLength(50);
    expect(reviewsConfig.hidden_review_ids).toEqual(sixtyIds.slice(0, 50));
  });
});

describe("toEditableSettingsPayload con hero_photo", () => {
  const VALID = "https://abc.supabase.co/storage/v1/object/public/local_photos/portada.jpg";

  // Importa de nuevo para que la variable de entorno valga aunque se lea al cargar el módulo
  async function sanitize(payload: Record<string, unknown>, supabaseUrl = "https://abc.supabase.co") {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", supabaseUrl);
    vi.resetModules();
    const mod = await import("@/lib/settings/sanitize");
    return mod.toEditableSettingsPayload(payload);
  }

  afterEach(() => vi.unstubAllEnvs());

  it("no agrega la clave si no venía", async () => {
    expect(await sanitize({ slogan: "x" })).toEqual({ slogan: "x" });
  });

  it.each([null, ""])("%j queda en null", async (value) => {
    expect(await sanitize({ hero_photo: value })).toEqual({ hero_photo: null });
  });

  it("conserva una URL pública del Supabase propio", async () => {
    expect(await sanitize({ hero_photo: VALID })).toEqual({ hero_photo: VALID });
  });

  it.each([
    "https://otro.supabase.co/storage/v1/object/public/local_photos/a.jpg",
    "http://abc.supabase.co/storage/v1/object/public/local_photos/a.jpg",
    "https://abc.supabase.co/otra/ruta/a.jpg",
    "https://ejemplo.com/a.jpg",
    "/images/home.jpg",
    "javascript:alert(1)",
    "hola",
    123,
  ])("quita la clave para %j", async (value) => {
    expect(await sanitize({ slogan: "x", hero_photo: value })).toEqual({ slogan: "x" });
  });

  it("sin la variable de entorno acepta cualquier host https con la ruta pública", async () => {
    const url = "https://otro.supabase.co/storage/v1/object/public/local_photos/a.jpg";
    expect(await sanitize({ hero_photo: url }, "")).toEqual({ hero_photo: url });
  });
});
