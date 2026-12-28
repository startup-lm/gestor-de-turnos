import type { NextConfig } from "next";

type Redirects = Awaited<ReturnType<NonNullable<NextConfig["redirects"]>>>;

/**
 * Direcciones de la app anterior. Son temporales a propósito: un redirect permanente
 * queda guardado en el navegador e impediría volver a la app vieja.
 */
export const LEGACY_REDIRECTS: Redirects = [
  { source: "/dashboard", destination: "/admin", permanent: false },
  { source: "/barbers/:id", destination: "/admin", permanent: false },
  { source: "/admin/ventas", destination: "/admin?tab=ventas", permanent: false },
];
