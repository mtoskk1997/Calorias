import type { Meal, MealKind, NutritionConfig } from "./config";

export const FOOD_GROUPS = ["protein", "carb", "fat", "fruit", "vegetable"] as const;
export type FoodGroup = (typeof FOOD_GROUPS)[number];

export const FOOD_GROUP_LABELS: Record<FoodGroup, string> = {
  protein: "Proteínas",
  carb: "Carbohidratos",
  fat: "Grasas",
  fruit: "Frutas",
  vegetable: "Verduras",
};

/** Valores cada 100 g. */
export interface Food {
  id: number;
  name: string;
  group: FoodGroup;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** Unidad práctica opcional (p. ej. "huevo" de 50 g). */
  unitName: string | null;
  unitG: number | null;
  forMain: boolean;
  forSnack: boolean;
}

export interface Macros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface Portion extends Macros {
  food: Food;
  grams: number;
  /** Cantidad en unidades, si el alimento tiene unidad. */
  units: number | null;
}

/** Densidad mínima (g del macro cada 100 g) para que un alimento sirva como fuente de ese macro. */
const MIN_DENSITY = 5;
/** Una opción no puede llevarse más que esta parte de las kcal de la comida (si no, desarma el resto). */
const MAX_SHARE_OF_MEAL: Record<MealGroupOptions["group"], number> = { protein: 0.6, carb: 0.6, fat: 0.4 };
/** Más unidades que esto no es práctico (12 claras, 7 huevos): mejor combinar opciones. */
const MAX_UNITS = 6;

export function macrosFor(food: Food, grams: number): Macros {
  const f = grams / 100;
  return {
    kcal: Math.round(food.kcal * f),
    proteinG: Math.round(food.proteinG * f),
    carbsG: Math.round(food.carbsG * f),
    fatG: Math.round(food.fatG * f),
  };
}

/** Redondea a una cantidad práctica: unidades enteras (o medias si la unidad es chica, como una cucharada) o gramos de a 5 / 10. */
export function practicalAmount(food: Food, rawGrams: number): { grams: number; units: number | null } {
  if (food.unitG && food.unitName) {
    const step = food.unitG <= 20 ? 0.5 : 1;
    const units = Math.max(step, Math.round(rawGrams / food.unitG / step) * step);
    return { grams: Math.round(units * food.unitG), units };
  }
  const step = rawGrams >= 100 ? 10 : 5;
  return { grams: Math.max(5, Math.round(rawGrams / step) * step), units: null };
}

export function portionFor(food: Food, rawGrams: number): Portion {
  const { grams, units } = practicalAmount(food, rawGrams);
  return { food, grams, units, ...macrosFor(food, grams) };
}

export interface MealGroupOptions {
  group: "protein" | "carb" | "fat";
  /** Gramos del macro a cubrir con este grupo. */
  targetG: number;
  options: Portion[];
}

export interface MealPlan {
  meal: Meal;
  target: Macros;
  groups: MealGroupOptions[];
  /** Gramos mínimos de verdura (solo comidas principales). */
  vegetablesMinG: number;
}

const suits = (food: Food, kind: MealKind) => (kind === "main" ? food.forMain : food.forSnack);

/**
 * Reparte los macros del día en comidas y, para cada una, calcula cuánto de cada alimento
 * cubre la meta de su grupo. Es un sistema de intercambios: se elige una opción por grupo.
 */
export function buildMealPlans(daily: Macros, foods: Food[], config: NutritionConfig): MealPlan[] {
  return config.meals.map((meal) => {
    const share = meal.pct / 100;
    const target: Macros = {
      kcal: Math.round(daily.kcal * share),
      proteinG: Math.round(daily.proteinG * share),
      carbsG: Math.round(daily.carbsG * share),
      fatG: Math.round(daily.fatG * share),
    };
    const available = foods.filter((f) => suits(f, meal.kind));

    const options = (
      group: MealGroupOptions["group"],
      groups: FoodGroup[],
      macro: "proteinG" | "carbsG" | "fatG",
      targetG: number,
    ) =>
      available
        .filter((f) => groups.includes(f.group) && f[macro] >= MIN_DENSITY)
        .map((f) => portionFor(f, (targetG / f[macro]) * 100))
        .filter((p) => p.kcal <= target.kcal * MAX_SHARE_OF_MEAL[group] && (p.units ?? 0) <= MAX_UNITS)
        .sort((a, b) => a.kcal - b.kcal);

    const fatTarget = Math.round((target.fatG * config.addedFatSharePct) / 100);
    const carbGroups: FoodGroup[] = meal.kind === "snack" ? ["carb", "fruit"] : ["carb"];

    return {
      meal,
      target,
      groups: [
        { group: "protein", targetG: target.proteinG, options: options("protein", ["protein"], "proteinG", target.proteinG) },
        { group: "carb", targetG: target.carbsG, options: options("carb", carbGroups, "carbsG", target.carbsG) },
        { group: "fat", targetG: fatTarget, options: options("fat", ["fat"], "fatG", fatTarget) },
      ],
      vegetablesMinG: meal.kind === "main" ? config.vegetablesMinG : 0,
    };
  });
}

/** "185 g" o "3 huevos (150 g)". */
export function formatPortion(p: Portion): string {
  if (p.units != null && p.food.unitName) {
    const n = p.units.toLocaleString("es-AR");
    const unit = p.units === 1 || p.units === 0.5 ? p.food.unitName : pluralize(p.food.unitName);
    return `${n} ${unit} (${p.grams} g)`;
  }
  return `${p.grams} g`;
}

function pluralize(word: string): string {
  // Solo la primera palabra: "cucharada de aceite" → "cucharadas de aceite".
  const [first, ...rest] = word.split(" ");
  const plural = /[aeiou]$/i.test(first) ? `${first}s` : `${first}es`;
  return [plural, ...rest].join(" ");
}
