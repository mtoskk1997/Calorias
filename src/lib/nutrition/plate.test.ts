import { describe, expect, it } from "vitest";
import type { Food } from "./exchanges";
import { dayStatus, remainingMacros, suggestCompletions, sumMacros } from "./plate";

const base = { unitName: null, unitG: null, maxPortionG: null, forMain: true, forSnack: true };
const huevo: Food = { ...base, id: 1, name: "Huevo", group: "protein", kcal: 143, proteinG: 12.6, carbsG: 0.7, fatG: 9.5, unitName: "huevo", unitG: 50, maxPortionG: 150 };
const yogur: Food = { ...base, id: 2, name: "Yogur griego", group: "protein", kcal: 59, proteinG: 10.2, carbsG: 3.6, fatG: 0.4, maxPortionG: 300 };
const pan: Food = { ...base, id: 3, name: "Pan", group: "carb", kcal: 266, proteinG: 7.6, carbsG: 50.6, fatG: 3.3 };
const banana: Food = { ...base, id: 4, name: "Banana", group: "fruit", kcal: 89, proteinG: 1.1, carbsG: 22.8, fatG: 0.3, unitName: "banana", unitG: 120 };
const palta: Food = { ...base, id: 5, name: "Palta", group: "fat", kcal: 160, proteinG: 2, carbsG: 8.5, fatG: 14.7 };
const foods = [huevo, yogur, pan, banana, palta];

describe("plato", () => {
  const target = { kcal: 540, proteinG: 42, carbsG: 58, fatG: 16 };
  // 2 huevos
  const plato = [{ kcal: 143, proteinG: 13, carbsG: 1, fatG: 10 }];

  it("suma y calcula lo que falta", () => {
    const consumed = sumMacros(plato);
    expect(remainingMacros(target, consumed)).toEqual({ kcal: 397, proteinG: 29, carbsG: 57, fatG: 6 });
  });

  it("sugiere completar sin repetir lo que ya está, con fruta en desayuno", () => {
    const rem = remainingMacros(target, sumMacros(plato));
    const groups = suggestCompletions(rem, foods, "snack", [huevo.id]);
    expect(groups.map((g) => g.group)).toEqual(["protein", "carb", "fat"]);
    const prot = groups[0].options;
    expect(prot.map((o) => o.food.id)).toEqual([yogur.id]);
    expect(prot[0].grams).toBe(280); // 29 / 10,2 × 100 = 284 → 280
    expect(groups[1].options.map((o) => o.food.id)).toContain(banana.id);
    // Grasas: falta lo real (6 g), no la mitad de la meta.
    expect(groups[2].targetG).toBe(6);
  });

  it("no sugiere lo que ya está cubierto", () => {
    const groups = suggestCompletions({ kcal: 20, proteinG: 2, carbsG: 5, fatG: 1 }, foods, "snack");
    expect(groups).toEqual([]);
  });
});

it("dayStatus", () => {
  expect(dayStatus(2000, 1700)).toBe("under");
  expect(dayStatus(2000, 2050)).toBe("on_track");
  expect(dayStatus(2000, 2200)).toBe("over");
});
