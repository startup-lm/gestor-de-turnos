// @vitest-environment node
import { describe, it, expect } from "vitest";
import { LEGACY_REDIRECTS } from "@/lib/navigation/legacyRedirects";
import nextConfig from "@/next.config";

const EXPECTED = [
  { source: "/dashboard", destination: "/admin", permanent: false },
  { source: "/barbers/:id", destination: "/admin", permanent: false },
  { source: "/admin/ventas", destination: "/admin?tab=ventas", permanent: false },
];

describe("direcciones de la app anterior", () => {
  it("redirige de forma temporal cada dirección vieja a su pantalla nueva", () => {
    expect(LEGACY_REDIRECTS).toHaveLength(EXPECTED.length);
    expect(LEGACY_REDIRECTS).toEqual(expect.arrayContaining(EXPECTED));
  });

  it("next.config usa esa lista", async () => {
    const config = nextConfig as { redirects?: () => Promise<unknown[]> };

    expect(config.redirects).toBeTypeOf("function");
    expect(await config.redirects!()).toEqual(expect.arrayContaining(EXPECTED));
  });
});
