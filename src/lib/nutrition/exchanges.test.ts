import { describe, expect, it } from "vitest";
import { DEFAULT_NUTRITION_CONFIG as cfg, nutritionConfigSchema, normalizeConfig } from "./config";
import {
  mealTargets,
  buildMealPlans,
  diverseOptions,
  type Food,
  formatGrams,
  formatPortion,
  portionFor,
  practicalAmount,
} from "./exchanges";

const base = { unitName: null, unitG: null, maxPortionG: null, forMain: true, forSnack: true };
const pollo: Food = { ...base, id: 1, name: "Pechuga de pollo, cocida", group: "protein", kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6, forSnack: false };
const huevo: Food = { ...base, id: 2, name: "Huevo", group: "protein", kcal: 143, proteinG: 12.6, carbsG: 0.7, fatG: 9.5, unitName: "huevo", unitG: 50, maxPortionG: 150 };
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
  it("en el tope redondea para abajo", () => {
    expect(practicalAmount({ ...pollo, maxPortionG: 250 }, 400).grams).toBe(250);
    expect(practicalAmount(huevo, 400)).toEqual({ grams: 150, units: 3 });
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

  it("respeta el tope del alimento y lo marca como parcial en vez de ocultarlo", () => {
    // Desayuno: 40 g de proteína → harían falta 6,5 huevos; el tope es 3.
    const prot = plans[0].groups.find((g) => g.group === "protein")!;
    const h = prot.options.find((o) => o.food.id === huevo.id)!;
    expect(h).toMatchObject({ units: 3, grams: 150, partial: true });
    expect(h.coversG).toBe(19);
    // Las completas van primero, ordenadas por kcal.
    const full = prot.options.filter((o) => !o.partial);
    expect(prot.options.slice(0, full.length)).toEqual(full);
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

describe("diverseOptions y formatGrams", () => {
  it("prioriza variedad de grupos manteniendo el orden", () => {
    const opts = [portionFor(banana, 120), portionFor({ ...banana, id: 9 }, 120), portionFor(arroz, 100)];
    expect(diverseOptions(opts, 2).map((o) => o.food.id)).toEqual([banana.id, arroz.id]);
  });
  it("muestra unidades cuando corresponde", () => {
    expect(formatGrams(huevo, 100)).toBe("2 huevos (100 g)");
    expect(formatGrams(huevo, 80)).toBe("80 g");
    expect(formatGrams(pollo, 150)).toBe("150 g");
  });
});

describe("mealTargets", () => {
  const daily = { kcal: 2000, proteinG: 160, carbsG: 205, fatG: 60 }; // 640 + 820 + 540 = 2000 kcal
  const meals = [{ pct: 25 }, { pct: 30 }, { pct: 15 }, { pct: 30 }];

  it("con 0 % todo sigue el % de calorías", () => {
    expect(mealTargets(daily, meals)[2]).toEqual({ kcal: 300, proteinG: 24, carbsG: 31, fatG: 9 });
  });

  it("con 100 % la proteína es igual en todas y los carbohidratos compensan las kcal", () => {
    const t = mealTargets(daily, meals, 100);
    expect(t.map((m) => m.proteinG)).toEqual([40, 40, 40, 40]);
    expect(t.map((m) => m.kcal)).toEqual([500, 600, 300, 600]);
    // Merienda: 300 − 40×4 − 9×9 = 59 kcal → 15 g de carbohidratos
    expect(t[2]).toEqual({ kcal: 300, proteinG: 40, carbsG: 15, fatG: 9 });
    // El total del día se mantiene (salvo redondeo).
    expect(t.reduce((a, m) => a + m.proteinG, 0)).toBe(160);
    expect(Math.abs(t.reduce((a, m) => a + m.carbsG, 0) - 205)).toBeLessThanOrEqual(2);
  });

  it("con 50 % mezcla ambos repartos", () => {
    // Merienda: 160 × (0,5/4 + 0,5 × 0,15) = 32 g
    expect(mealTargets(daily, meals, 50)[2].proteinG).toBe(32);
  });

  it("los carbohidratos nunca quedan negativos", () => {
    const t = mealTargets({ kcal: 1200, proteinG: 200, carbsG: 20, fatG: 40 }, [{ pct: 10 }, { pct: 90 }], 100);
    expect(t[0].carbsG).toBe(0);
  });

  it("una configuración guardada sin el campo usa 0 %", () => {
    const viejo: Record<string, unknown> = structuredClone(cfg);
    delete viejo.proteinEvenPct;
    expect(normalizeConfig(viejo).proteinEvenPct).toBe(0);
  });
});
