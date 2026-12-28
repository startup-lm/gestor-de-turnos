// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import sharp from "sharp";
import { APP_ICON_SIZES, buildAppIcons, renderAppIcon } from "@/lib/branding/appIcon";

const SUPABASE_URL = "https://proyecto.supabase.co";
const LOGO = `${SUPABASE_URL}/storage/v1/object/public/branding/logo.png`;
const FOREIGN = "https://otro.example/storage/v1/object/public/branding/logo.png";
const HTTP_LOGO = "http://proyecto.supabase.co/storage/v1/object/public/branding/logo.png";
const BACKGROUND = "#123456";
const MB = 1024 * 1024;

const GENERIC = {
  icon: "/icon-192x192.png",
  apple: "/icon-192x192.png",
  manifest: [
    { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
    { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
  ],
};

const solid = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } } })
    .png()
    .toBuffer();

function serve(body: Buffer | string, init?: ResponseInit) {
  const fetchMock = vi.fn(async () => new Response(new Uint8Array(Buffer.from(body)), init));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const render = (size = 512, background: string | null | undefined = BACKGROUND) =>
  renderAppIcon({ logoUrl: LOGO, background, size });

async function read(png: Buffer | null) {
  expect(png).not.toBeNull();
  const meta = await sharp(png!).metadata();
  const { data, info } = await sharp(png!).raw().toBuffer({ resolveWithObject: true });
  const pixel = (x: number, y: number) => {
    const i = (y * info.width + x) * info.channels;
    return [data[i], data[i + 1], data[i + 2]];
  };
  return { meta, info, pixel };
}

/** Caja que ocupa el rojo del logo sobre el fondo. */
async function redBox(png: Buffer | null) {
  const { info, pixel } = await read(png);
  let left = info.width;
  let top = info.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const [r, g, b] = pixel(x, y);
      if (r > 136 && g < 60 && b < 60) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  return {
    width: right - left + 1,
    height: bottom - top + 1,
    marginX: [left, info.width - 1 - right],
    marginY: [top, info.height - 1 - bottom],
  };
}

const near = (value: number, expected: number, tolerance = 2) =>
  expect(Math.abs(value - expected), `${value} contra ${expected}`).toBeLessThanOrEqual(tolerance);

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("buildAppIcons", () => {
  it("expone los tres tamaños", () => {
    expect(APP_ICON_SIZES).toEqual([180, 192, 512]);
  });

  it("con logo propio apunta a la ruta de íconos", () => {
    expect(buildAppIcons(LOGO)).toEqual({
      icon: "/app-icon/192",
      apple: "/app-icon/180",
      manifest: [
        { src: "/app-icon/192", sizes: "192x192", type: "image/png" },
        { src: "/app-icon/512", sizes: "512x512", type: "image/png" },
      ],
    });
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["vacío", ""],
    ["de otro host", FOREIGN],
    ["http", HTTP_LOGO],
  ])("con logo %s usa los genéricos", (_name, logo) => {
    expect(buildAppIcons(logo)).toEqual(GENERIC);
  });
});

describe("renderAppIcon: imagen", () => {
  it.each([
    ["apaisado", 600, 470],
    ["vertical", 470, 600],
  ])("deja un logo %s entero, centrado, sin deformar y opaco sobre el fondo", async (_name, w, h) => {
    serve(await solid(w, h));

    const png = await render();
    const { meta, pixel } = await read(png);

    expect(meta.format).toBe("png");
    expect([meta.width, meta.height]).toEqual([512, 512]);
    expect(meta.channels).toBe(3);
    expect(meta.hasAlpha).toBe(false);
    for (const [x, y] of [[0, 0], [511, 0], [0, 511], [511, 511]]) {
      expect(pixel(x, y)).toEqual([0x12, 0x34, 0x56]);
    }
    const box = await redBox(png);
    near(Math.max(box.width, box.height), 430);
    near(box.width, w > h ? 430 : (430 * w) / h);
    near(box.height, h > w ? 430 : (430 * h) / w);
    near(box.marginX[0], box.marginX[1]);
    near(box.marginY[0], box.marginY[1]);
  });

  it.each([180, 192])("respeta el tamaño %i", async (size) => {
    serve(await solid(600, 470));

    const png = await render(size);
    const { meta } = await read(png);

    expect([meta.width, meta.height, meta.channels]).toEqual([size, size, 3]);
    near((await redBox(png)).width, Math.round(size * 0.84), 1);
  });

  it("amplía un logo chico", async () => {
    serve(await solid(50, 50));

    const box = await redBox(await render());

    near(box.width, 430);
    near(box.height, 430);
  });

  it("muestra el fondo donde el logo es transparente", async () => {
    const half = await solid(300, 470);
    const logo = await sharp({
      create: { width: 600, height: 470, channels: 4, background: { r: 0, g: 255, b: 0, alpha: 0 } },
    })
      .composite([{ input: half, left: 300, top: 0 }])
      .png()
      .toBuffer();
    serve(logo);

    const { pixel } = await read(await render());

    expect(pixel(150, 256)).toEqual([0x12, 0x34, 0x56]);
    expect(pixel(362, 256)).toEqual([255, 0, 0]);
  });

  it.each([
    ["null", null, [0, 0, 0]],
    ["undefined", undefined, [0, 0, 0]],
    ["\"red\"", "red", [0, 0, 0]],
    ["#abc", "#abc", [0xaa, 0xbb, 0xcc]],
  ])("con fondo %s pinta el color que corresponde", async (_name, background, expected) => {
    serve(await solid(100, 100));

    const png = await renderAppIcon({ logoUrl: LOGO, background, size: 192 });

    expect((await read(png)).pixel(0, 0)).toEqual(expected);
  });

  it.each(["jpeg", "webp", "gif"] as const)("acepta un logo %s", async (format) => {
    serve(await sharp(await solid(100, 100)).toFormat(format).toBuffer());

    expect((await read(await render(192))).meta.format).toBe("png");
  });
});

describe("renderAppIcon: descarga", () => {
  it("pide el logo sin seguir redirecciones, con plazo de 5 segundos y sin encabezados", async () => {
    const fetchMock = serve(await solid(100, 100));
    const timeout = vi.spyOn(AbortSignal, "timeout");

    await render(192);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(LOGO, { redirect: "error", signal: expect.any(AbortSignal) });
    expect(timeout).toHaveBeenCalledWith(5000);
  });

  it("acepta un archivo que pesa menos de 5 MB", async () => {
    serve(Buffer.concat([await solid(100, 100), Buffer.alloc(4 * MB)]));

    expect(await render(192)).not.toBeNull();
  });

  it.each([
    ["se vence el plazo", new DOMException("timeout", "TimeoutError")],
    ["hay una redirección o falla la red", new TypeError("fetch failed")],
  ])("da null si %s", async (_name, error) => {
    const fetchMock = vi.fn().mockRejectedValue(error);
    vi.stubGlobal("fetch", fetchMock);

    expect(await render()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("da null si la respuesta no es ok", async () => {
    serve(await solid(100, 100), { status: 404 });

    expect(await render()).toBeNull();
  });

  it("da null si content-length pasa los 5 MB", async () => {
    serve(await solid(100, 100), { headers: { "content-length": String(5 * MB + 1) } });

    expect(await render()).toBeNull();
  });

  it("da null y cancela la descarga si el cuerpo pasa los 5 MB sin content-length", async () => {
    const image = await solid(100, 100);
    let chunks = 0;
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        // La imagen es válida: solo el peso puede hacer que se rechace.
        controller.enqueue(chunks === 0 ? new Uint8Array(image) : new Uint8Array(MB));
        chunks++;
        if (chunks === 40) controller.close();
      },
      cancel,
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body)));

    expect(await render()).toBeNull();
    expect(cancel).toHaveBeenCalled();
    expect(chunks).toBeLessThan(10);
  });

  it("da null si los bytes no son una imagen", async () => {
    serve("esto no es una imagen", { headers: { "content-type": "image/png" } });

    expect(await render()).toBeNull();
  });

  it("da null con un SVG servido como logo.png", async () => {
    serve(
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="red"/></svg>',
      { headers: { "content-type": "image/png" } }
    );

    expect(await render()).toBeNull();
  });

  it("da null con una imagen de demasiados píxeles", async () => {
    serve(await solid(6000, 6000));

    expect(await render()).toBeNull();
  }, 30_000);

  it.each([
    ["de otro host", FOREIGN],
    ["http", HTTP_LOGO],
    ["null", null],
    ["undefined", undefined],
  ])("con un logo %s no hace ningún pedido", async (_name, logoUrl) => {
    const fetchMock = serve(await solid(100, 100));

    expect(await renderAppIcon({ logoUrl, background: BACKGROUND, size: 192 })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sin la variable de Supabase no hace ningún pedido", async () => {
    const fetchMock = serve(await solid(100, 100));
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined);

    expect(await render()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
