import { describe, expect, it } from "vitest";
import { foodInputSchema, kcalMismatchPct } from "./food-schema";

const ok = {
  name: "Pollo", group: "protein", kcal: "165", proteinG: "31", carbsG: "0", fatG: "3.6",
  unitName: "", unitG: "", maxPortionG: "", forMain: true, forSnack: false, active: true, sortOrder: "10", source: "",
};

describe("foodInputSchema", () => {
  it("acepta un alimento válido", () => {
    const r = foodInputSchema.parse(ok);
    expect(r).toMatchObject({ kcal: 165, unitName: null, unitG: null, maxPortionG: null, source: null });
    expect(foodInputSchema.parse({ ...ok, maxPortionG: "250" }).maxPortionG).toBe(250);
  });
  it("macros que suman más de 100 g", () => {
    expect(foodInputSchema.safeParse({ ...ok, proteinG: "60", carbsG: "50" }).success).toBe(false);
  });
  it("unidad incompleta", () => {
    expect(foodInputSchema.safeParse({ ...ok, unitName: "huevo" }).success).toBe(false);
    expect(foodInputSchema.parse({ ...ok, unitName: "huevo", unitG: "50" }).unitG).toBe(50);
  });
  it("sin tipo de comida", () => {
    expect(foodInputSchema.safeParse({ ...ok, forMain: false, forSnack: false }).success).toBe(false);
  });
});

it("kcalMismatchPct", () => {
  expect(kcalMismatchPct({ kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6 })).toBe(5);
  expect(kcalMismatchPct({ kcal: 100, proteinG: 0, carbsG: 0, fatG: 30 })).toBe(170);
});
