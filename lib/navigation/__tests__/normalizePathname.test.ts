import { describe, it, expect } from "vitest";
import { normalizePathname } from "@/lib/navigation/normalizePathname";

describe("normalizePathname", () => {
  it.each([null, undefined, ""])("devuelve null para %s", (value) => {
    expect(normalizePathname(value)).toBeNull();
  });

  it.each([
    ["/index", "/"],
    ["/turnos/", "/turnos"],
    ["/", "/"],
    ["/turnos", "/turnos"],
    ["/index-algo", "/index-algo"],
  ])("normaliza %s a %s", (input, expected) => {
    expect(normalizePathname(input)).toBe(expected);
  });
});
