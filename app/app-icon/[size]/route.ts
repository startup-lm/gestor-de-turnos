import { APP_ICON_SIZES, renderAppIcon } from "@/lib/branding/appIcon";
import { getBusinessSettings } from "@/lib/repository/businessSettings";

export const runtime = "nodejs";
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return APP_ICON_SIZES.map((size) => ({ size: String(size) }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = Number((await params).size);
  const settings = await getBusinessSettings();
  const png = await renderAppIcon({
    logoUrl: settings.business_logo,
    background: settings.theme_colors?.background,
    size,
  });

  if (!png) {
    // Location relativa: NextResponse.redirect y Response.redirect exigen una URL absoluta.
    const location = size === 512 ? "/icon-512x512.png" : "/icon-192x192.png";
    return new Response(null, { status: 307, headers: { Location: location } });
  }

  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
  });
}
