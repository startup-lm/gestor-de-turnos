/** Indica si el valor es la dirección de una imagen pública del Supabase propio. */
export function isOwnPublicImageUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    return (
      url.protocol === "https:" &&
      url.pathname.startsWith("/storage/v1/object/public/") &&
      (!supabaseUrl || url.host === new URL(supabaseUrl).host)
    );
  } catch {
    return false;
  }
}
