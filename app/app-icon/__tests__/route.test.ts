// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import sharp from "sharp";
import { GET, generateStaticParams, revalidate, dynamicParams, runtime } from "@/app/app-icon/[size]/route";

const getBusinessSettings = vi.hoisted(() => vi.fn());

vi.mock("@/lib/repository/businessSettings", () => ({ getBusinessSettings }));

const SUPABASE_URL = "https://proyecto.supabase.co";
const LOGO = `${SUPABASE_URL}/storage/v1/object/public/branding/logo.png`;

const get = (size: string) =>
  GET(new Request(`http://localhost/app-icon/${size}`), { params: Promise.resolve({ size }) });

let logo: Buffer;
const fetchMock = vi.fn();

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);
  logo = await sharp({
    create: { width: 600, height: 470, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } },
  })
    .png()
    .toBuffer();
  fetchMock.mockReset().mockImplementation(async () => new Response(new Uint8Array(logo)));
  vi.stubGlobal("fetch", fetchMock);
  getBusinessSettings.mockReset().mockResolvedValue({
    slot_step_minutes: 30,
    business_logo: LOGO,
    theme_colors: { background: "#123456" },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("GET /app-icon/[size]", () => {
  it("se genera estática para los tres tamaños y se revalida cada hora", async () => {
    const params = await generateStaticParams();

    expect(params).toHaveLength(3);
    expect(params).toEqual(expect.arrayContaining([{ size: "180" }, { size: "192" }, { size: "512" }]));
    expect(revalidate).toBe(3600);
    expect(dynamicParams).toBe(false);
    expect(runtime).toBe("nodejs");
  });

  it.each(["180", "192", "512"])("responde el logo del local como PNG de %s", async (size) => {
    const response = await get(size);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
    const png = Buffer.from(await response.arrayBuffer());
    const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height, info.channels]).toEqual([Number(size), Number(size), 3]);
    expect([data[0], data[1], data[2]]).toEqual([0x12, 0x34, 0x56]);
    const center = (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * 3;
    expect([data[center], data[center + 1], data[center + 2]]).toEqual([255, 0, 0]);
  });

  const fallbacks: [string, () => void][] = [
    ["no hay logo", () => getBusinessSettings.mockResolvedValue({ slot_step_minutes: 30 })],
    [
      "el logo es de otro host",
      () =>
        getBusinessSettings.mockResolvedValue({
          business_logo: "https://otro.example/storage/v1/object/public/branding/logo.png",
        }),
    ],
    [
      "el logo es http",
      () =>
        getBusinessSettings.mockResolvedValue({
          business_logo: "http://proyecto.supabase.co/storage/v1/object/public/branding/logo.png",
        }),
    ],
    ["el logo no existe", () => fetchMock.mockImplementation(async () => new Response("", { status: 404 }))],
    ["el logo está corrupto", () => fetchMock.mockImplementation(async () => new Response("roto"))],
    ["la descarga falla", () => fetchMock.mockRejectedValue(new TypeError("fetch failed"))],
  ];

  describe.each(fallbacks)("si %s", (_name, arrange) => {
    it.each([
      ["180", "/icon-192x192.png"],
      ["192", "/icon-192x192.png"],
      ["512", "/icon-512x512.png"],
    ])("el tamaño %s redirige al ícono genérico", async (size, location) => {
      arrange();

      const response = await get(size);

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(location);
    });
  });

  it("no hace pedidos de red con un logo de otro host", async () => {
    getBusinessSettings.mockResolvedValue({
      business_logo: "https://otro.example/storage/v1/object/public/branding/logo.png",
    });

    await get("192");

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
