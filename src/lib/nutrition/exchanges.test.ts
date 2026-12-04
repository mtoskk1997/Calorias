import { describe, expect, it } from "vitest";
import { DEFAULT_NUTRITION_CONFIG as cfg, nutritionConfigSchema, normalizeConfig } from "./config";
import { buildMealPlans, type Food, formatPortion, portionFor, practicalAmount } from "./exchanges";

const base = { unitName: null, unitG: null, forMain: true, forSnack: true };
const pollo: Food = { ...base, id: 1, name: "Pechuga de pollo, cocida", group: "protein", kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, forSnack: false };
const huevo: Food = { ...base, id: 2, name: "Huevo", group: "protein", kcal: 143, proteinG: 12.6, carbsG: 0.7, fatG: 9.5, unitName: "huevo", unitG: 50 };
const arroz: Food = { ...base, id: 3, name: "Arroz, cocido", group: "carb", kcal: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3, forSnack: false };
const banana: Food = { ...base, id: 4, name: "Banana", group: "fruit", kcal: 89, proteinG: 1.1, carbsG: 22.8, fatG: 0.3, unitName: "banana", unitG: 120 };
const aceite: Food = { ...base, id: 5, name: "Aceite de oliva", group: "fat", kcal: 884, proteinG: 0, carbsG: 0, fatG: 100, unitName: "cucharada", unitG: 14 };
const lechuga: Food = { ...base, id: 6, name: "Lechuga", group: "vegetable", kcal: 15, proteinG: 1.4, carbsG: 2.9, fatG: 0.2 };
const foods = [pollo, huevo, arroz, banana, aceite, lechuga];

describe("practicalAmount", () => {
  it("redondea gramos de a 10 arriba de 100 y de a 5 abajo", () => {
    expect(practicalAmount(pollo, 183).grams).toBe(180);
    expect(practicalAmount(pollo, 47).grams).toBe(45);
    expect(practicalAmount(pollo, 1).grams).toBe(5);
  });
  it("unidades enteras para unidades grandes", () => {
    expect(practicalAmount(huevo, 170)).toEqual({ grams: 150, units: 3 });
    expect(practicalAmount(huevo, 10)).toEqual({ grams: 50, units: 1 });
  });
  it("medias unidades para cucharadas", () => {
    expect(practicalAmount(aceite, 8)).toEqual({ grams: 7, units: 0.5 });
  });
});

describe("buildMealPlans", () => {
  const daily = { kcal: 2000, proteinG: 160, carbsG: 200, fatG: 60 };
  const plans = buildMealPlans(daily, foods, cfg);

  it("reparte el día según los % de cada comida", () => {
    expect(plans.map((p) => p.meal.name)).toEqual(["Desayuno", "Almuerzo", "Merienda", "Cena"]);
    expect(plans[1].target).toEqual({ kcal: 600, proteinG: 48, carbsG: 60, fatG: 18 });
  });

  it("calcula la porción que cubre la meta del grupo", () => {
    const almuerzo = plans[1];
    const prot = almuerzo.groups.find((g) => g.group === "protein")!;
    const p = prot.options.find((o) => o.food.id === pollo.id)!;
    expect(p.grams).toBe(150); // 48 / 31 × 100 = 154.8 → 150
    expect(Math.abs(p.proteinG - 48)).toBeLessThanOrEqual(2);
  });

  it("respeta el tipo de comida y no usa verduras como fuente", () => {
    const desayuno = plans[0];
    const ids = desayuno.groups.flatMap((g) => g.options.map((o) => o.food.id));
    expect(ids).not.toContain(pollo.id); // solo comidas principales
    expect(ids).not.toContain(arroz.id);
    expect(ids).toContain(banana.id); // la fruta cuenta como carbohidrato en desayuno y merienda
    expect(ids).not.toContain(lechuga.id);
    expect(plans[1].groups.find((g) => g.group === "carb")!.options.map((o) => o.food.id)).not.toContain(banana.id);
  });

  it("descarta opciones que se comen la comida o piden demasiadas unidades, y ordena por kcal", () => {
    // Desayuno: 500 kcal, 40 g de proteína → 6,5 huevos (≈ 450 kcal) no entra.
    const prot = plans[0].groups.find((g) => g.group === "protein")!;
    expect(prot.options.map((o) => o.food.id)).not.toContain(huevo.id);
    const kcals = plans[1].groups.flatMap((g) => g.options.map((o) => o.kcal));
    expect(kcals.length).toBeGreaterThan(0);
    for (const g of plans[1].groups) {
      const k = g.options.map((o) => o.kcal);
      expect(k).toEqual([...k].sort((a, b) => a - b));
    }
  });

  it("el grupo grasas cubre solo la parte configurada", () => {
    const fat = plans[1].groups.find((g) => g.group === "fat")!;
    expect(fat.targetG).toBe(9); // 18 × 50 %
  });

  it("verduras solo en comidas principales", () => {
    expect(plans[0].vegetablesMinG).toBe(0);
    expect(plans[1].vegetablesMinG).toBe(150);
  });
});

describe("formatPortion", () => {
  it("con y sin unidad", () => {
    expect(formatPortion(portionFor(pollo, 150))).toBe("150 g");
    expect(formatPortion(portionFor(huevo, 150))).toBe("3 huevos (150 g)");
    expect(formatPortion(portionFor(huevo, 50))).toBe("1 huevo (50 g)");
    expect(formatPortion(portionFor(aceite, 21))).toBe("1,5 cucharadas (21 g)");
  });
});

describe("config de comidas", () => {
  it("una versión guardada sin comidas toma los valores por defecto", () => {
    const viejo: Record<string, unknown> = structuredClone(cfg);
    delete viejo.meals;
    delete viejo.addedFatSharePct;
    delete viejo.vegetablesMinG;
    const c = normalizeConfig(viejo);
    expect(c.meals).toEqual(cfg.meals);
    expect(c.addedFatSharePct).toBe(50);
  });
  it("los % de las comidas tienen que sumar 100", () => {
    const bad = { ...cfg, meals: cfg.meals.map((m) => ({ ...m, pct: 20 })) };
    expect(nutritionConfigSchema.safeParse(bad).success).toBe(false);
  });
});
