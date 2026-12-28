import fs from "fs";
import path from "path";
import postcss, { type Rule } from "postcss";
import { describe, it, expect } from "vitest";

// Selector formado solo por la etiqueta `a`, con o sin pseudoclase
const BARE_LINK = /^a(::?[\w-]+(\([^)]*\))?)*$/;

const stylesDir = path.join(process.cwd(), "styles");

const linkRules = fs
  .readdirSync(stylesDir)
  .filter((file) => file.endsWith(".css"))
  .flatMap((file) => {
    const found: { file: string; rule: Rule }[] = [];
    postcss.parse(fs.readFileSync(path.join(stylesDir, file), "utf-8")).walkRules((rule) => {
      if (rule.selectors.some((selector) => BARE_LINK.test(selector))) found.push({ file, rule });
    });
    return found;
  });

const isInBaseLayer = (rule: Rule) => {
  for (let node = rule.parent; node && node.type !== "root"; node = node.parent as typeof node) {
    if (node.type === "atrule" && "name" in node && node.name === "layer" && node.params === "base") {
      return true;
    }
  }
  return false;
};

const valuesOf = (selector: string, prop: string) =>
  linkRules
    .filter(({ rule }) => rule.selectors.includes(selector))
    .flatMap(({ rule }) =>
      rule.nodes.flatMap((node) => (node.type === "decl" && node.prop === prop ? [node.value] : []))
    );

describe("estilos de los enlaces", () => {
  it("las reglas de la etiqueta `a` están dentro de @layer base", () => {
    const outside = linkRules
      .filter(({ rule }) => !isInBaseLayer(rule))
      .map(({ file, rule }) => `${file}: ${rule.selector}`);

    expect(outside).toEqual([]);
  });

  it("conservan el color, el subrayado y la negrita al pasar el mouse", () => {
    expect(valuesOf("a", "color")).toEqual(["var(--secondary)"]);
    expect(valuesOf("a", "text-decoration")).toEqual(["none"]);
    expect(valuesOf("a:hover", "font-weight")).toEqual(["bold"]);
  });

  it("los íconos sociales del footer usan el color de acento al pasar el mouse", () => {
    const footer = fs.readFileSync(path.join(process.cwd(), "components/ui/Footer.tsx"), "utf-8");

    expect(footer).toContain("hover:text-[var(--accent)]");
    expect(footer).not.toContain("hover:text-[var(--primary)]");
  });
});
