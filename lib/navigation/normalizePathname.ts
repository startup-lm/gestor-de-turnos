/** Ruta sin la barra final, con `/index` tratado como `/`. */
export function normalizePathname(pathname: string | null | undefined): string | null {
  if (!pathname) return null;
  // Al regenerar la página estática, Vercel renderiza `/` con la ruta `/index`
  if (pathname === "/index") return "/";
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}
