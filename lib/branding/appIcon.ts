import { isOwnPublicImageUrl } from "@/lib/storage/publicImageUrl";

export const APP_ICON_SIZES = [180, 192, 512] as const;

const GENERIC_192 = "/icon-192x192.png";
const GENERIC_512 = "/icon-512x512.png";

const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const MAX_LOGO_PIXELS = 25_000_000;
const DOWNLOAD_TIMEOUT_MS = 5000;
/** Parte del ícono que ocupa el lado mayor del logo; el resto es margen. */
const LOGO_RATIO = 0.84;
const ALLOWED_FORMATS = ["png", "jpeg", "webp", "gif"];
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Íconos de la pestaña, de la pantalla de inicio y del manifiesto según el logo del local. */
export function buildAppIcons(businessLogo: string | null | undefined) {
  const own = isOwnPublicImageUrl(businessLogo);
  return {
    icon: own ? "/app-icon/192" : GENERIC_192,
    apple: own ? "/app-icon/180" : GENERIC_192,
    manifest: [
      { src: own ? "/app-icon/192" : GENERIC_192, sizes: "192x192", type: "image/png" as const },
      { src: own ? "/app-icon/512" : GENERIC_512, sizes: "512x512", type: "image/png" as const },
    ],
  };
}

/** Descarga el logo sin superar el peso máximo. Devuelve null si no se puede usar. */
async function downloadLogo(url: string): Promise<Buffer | null> {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok || Number(response.headers.get("content-length")) > MAX_LOGO_BYTES || !response.body) {
    await response.body?.cancel();
    return null;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks);
    total += value.byteLength;
    if (total > MAX_LOGO_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
}

/** Arma un PNG cuadrado y opaco con el logo entero y centrado sobre el fondo del local. */
export async function renderAppIcon({
  logoUrl,
  background,
  size,
}: {
  logoUrl: string | null | undefined;
  background: string | null | undefined;
  size: number;
}): Promise<Buffer | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !isOwnPublicImageUrl(logoUrl)) return null;

  try {
    const file = await downloadLogo(logoUrl);
    if (!file) return null;

    const { default: sharp } = await import("sharp");
    const image = sharp(file, { limitInputPixels: MAX_LOGO_PIXELS });
    // El formato se decide por el contenido: un SVG no se rasteriza, se llame como se llame.
    const { format } = await image.metadata();
    if (!format || !ALLOWED_FORMATS.includes(format)) return null;

    const side = Math.round(size * LOGO_RATIO);
    const logo = await image.rotate().resize(side, side, { fit: "inside" }).png().toBuffer();

    return await sharp({
      create: {
        width: size,
        height: size,
        channels: 3,
        background: background && HEX_COLOR.test(background) ? background : "#000000",
      },
    })
      .composite([{ input: logo, gravity: "center" }])
      .removeAlpha()
      .png()
      .toBuffer();
  } catch {
    // Sin ícono propio se usa el genérico: un logo roto no tiene que romper el sitio.
    return null;
  }
}
