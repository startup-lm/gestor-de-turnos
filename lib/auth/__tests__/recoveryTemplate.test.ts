import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const template = () => readFileSync(resolve(process.cwd(), "supabase/templates/recovery.html"), "utf8");

describe("plantilla del correo de recuperación", () => {
  it("enlaza a la pantalla con el token en el fragmento", () => {
    expect(template()).toMatch(
      /href=(["'])\{\{ \.SiteURL \}\}\/recuperar-contrasena#token_hash=\{\{ \.TokenHash \}\}&amp;type=recovery\1/
    );
  });

  it("no usa ConfirmationURL", () => {
    expect(template()).not.toContain("ConfirmationURL");
  });
});
