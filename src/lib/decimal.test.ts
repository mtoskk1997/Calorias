import { expect, it } from "vitest";
import { decimal, normalizeDecimal } from "./decimal";

it("acepta coma y punto", () => {
  expect(decimal("x").parse("79,6")).toBe(79.6);
  expect(decimal("x").parse(" 80.5 ")).toBe(80.5);
  expect(normalizeDecimal("")).toBeUndefined();
  expect(decimal("Ingresá tu peso").safeParse("").error?.issues[0].message).toBe("Ingresá tu peso");
});
