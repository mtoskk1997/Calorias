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
  /** Porción máxima razonable por comida (g). null = sin tope. */
  maxPortionG: number | null;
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
  /** true si el tope del alimento no alcanza para cubrir toda la meta: hay que completar con otro. */
  partial: boolean;
  /** Gramos del macro buscado que cubre esta porción. */
  coversG: number;
}

/** Densidad mínima (g del macro cada 100 g) para que un alimento sirva como fuente de ese macro. */
const MIN_DENSITY = 5;
/** Debajo de esta fracción de la meta, la porción se considera parcial. */
const FULL_COVERAGE = 0.9;

export type MacroKey = "proteinG" | "carbsG" | "fatG";

export function macrosFor(food: Food, grams: number): Macros {
  const f = grams / 100;
  return {
    kcal: Math.round(food.kcal * f),
    proteinG: Math.round(food.proteinG * f),
    carbsG: Math.round(food.carbsG * f),
    fatG: Math.round(food.fatG * f),
  };
}

/**
 * Redondea a una cantidad práctica: unidades enteras (o medias si la unidad es chica, como una
 * cucharada) o gramos de a 5 / 10. Nunca supera el tope del alimento.
 */
export function practicalAmount(food: Food, rawGrams: number): { grams: number; units: number | null } {
  const max = food.maxPortionG ?? Number.POSITIVE_INFINITY;
  const capped = Math.min(rawGrams, max);
  const atCap = rawGrams >= max;
  if (food.unitG && food.unitName) {
    const step = food.unitG <= 20 ? 0.5 : 1;
    const steps = capped / food.unitG / step;
    // En el tope se redondea para abajo, así no se pasa.
    const units = Math.max(step, (atCap ? Math.floor(steps + 1e-9) : Math.round(steps)) * step);
    return { grams: Math.round(units * food.unitG), units };
  }
  const step = capped >= 100 ? 10 : 5;
  const n = capped / step;
  return { grams: Math.max(5, (atCap ? Math.floor(n + 1e-9) : Math.round(n)) * step), units: null };
}

/** Porción que busca cubrir `targetG` del macro indicado, respetando el tope del alimento. */
export function portionToCover(food: Food, macro: MacroKey, targetG: number): Portion {
  const { grams, units } = practicalAmount(food, (targetG / food[macro]) * 100);
  const m = macrosFor(food, grams);
  const coversG = m[macro];
  return { food, grams, units, ...m, coversG, partial: coversG < targetG * FULL_COVERAGE };
}

/** Porción de una cantidad fija (sin meta). */
export function portionFor(food: Food, rawGrams: number): Portion {
  const { grams, units } = practicalAmount(food, rawGrams);
  return { food, grams, units, ...macrosFor(food, grams), coversG: 0, partial: false };
}

/**
 * Opciones para cubrir `targetG` de un macro con un alimento de los grupos dados.
 * Primero las que lo cubren completo (de menos a más kcal), después las parciales (de más a menos cobertura).
 */
export function groupOptions(foods: Food[], groups: FoodGroup[], macro: MacroKey, targetG: number): Portion[] {
  if (targetG <= 0) return [];
  return foods
    .filter((f) => groups.includes(f.group) && f[macro] >= MIN_DENSITY)
    .map((f) => portionToCover(f, macro, targetG))
    .sort((a, b) =>
      a.partial !== b.partial ? (a.partial ? 1 : -1) : a.partial ? b.coversG - a.coversG : a.kcal - b.kcal,
    );
}

export const suitsMeal = (food: Food, kind: MealKind) => (kind === "main" ? food.forMain : food.forSnack);

/** Grupos de donde salen los carbohidratos: en desayuno y merienda también la fruta. */
export const carbGroupsFor = (kind: MealKind): FoodGroup[] => (kind === "snack" ? ["carb", "fruit"] : ["carb"]);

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

/**
 * Metas de cada comida. Calorías y grasas siguen el % de la comida. La proteína puede repartirse
 * en parte por igual (`proteinEvenPct`): así las comidas chicas no quedan con muy poca. Los
 * carbohidratos se recalculan para que las kcal de la comida no cambien (nunca negativos).
 */
export function mealTargets(daily: Macros, meals: Pick<Meal, "pct">[], proteinEvenPct = 0): Macros[] {
  const even = Math.min(100, Math.max(0, proteinEvenPct)) / 100;
  return meals.map((meal) => {
    const share = meal.pct / 100;
    const kcal = Math.round(daily.kcal * share);
    const fatG = Math.round(daily.fatG * share);
    if (even === 0) {
      return { kcal, proteinG: Math.round(daily.proteinG * share), carbsG: Math.round(daily.carbsG * share), fatG };
    }
    const proteinG = Math.round(daily.proteinG * (even / meals.length + (1 - even) * share));
    const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
    return { kcal, proteinG, carbsG, fatG };
  });
}

/**
 * Reparte los macros del día en comidas y, para cada una, calcula cuánto de cada alimento
 * cubre la meta de su grupo. Es un sistema de intercambios: se elige una opción por grupo.
 */
export function buildMealPlans(daily: Macros, foods: Food[], config: NutritionConfig): MealPlan[] {
  const targets = mealTargets(daily, config.meals, config.proteinEvenPct);
  return config.meals.map((meal, i) => {
    const target = targets[i];
    const available = foods.filter((f) => suitsMeal(f, meal.kind));
    const fatTarget = Math.round((target.fatG * config.addedFatSharePct) / 100);

    return {
      meal,
      target,
      groups: [
        { group: "protein", targetG: target.proteinG, options: groupOptions(available, ["protein"], "proteinG", target.proteinG) },
        { group: "carb", targetG: target.carbsG, options: groupOptions(available, carbGroupsFor(meal.kind), "carbsG", target.carbsG) },
        { group: "fat", targetG: fatTarget, options: groupOptions(available, ["fat"], "fatG", fatTarget) },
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

/** Primeras `n` opciones priorizando variedad de grupo (p. ej. pan y fruta, no solo fruta). */
export function diverseOptions(options: Portion[], n: number): Portion[] {
  const picked: Portion[] = [];
  const seen = new Set<FoodGroup>();
  for (const o of options) {
    if (picked.length < n && !seen.has(o.food.group)) {
      picked.push(o);
      seen.add(o.food.group);
    }
  }
  for (const o of options) if (picked.length < n && !picked.includes(o)) picked.push(o);
  // Mantiene el orden original (completas primero, por kcal).
  return options.filter((o) => picked.includes(o));
}

/** "2 huevos (100 g)" si los gramos equivalen a unidades enteras o medias; si no, "135 g". */
export function formatGrams(food: Pick<Food, "unitName" | "unitG">, grams: number): string {
  if (food.unitName && food.unitG) {
    const units = grams / food.unitG;
    const half = Math.round(units * 2) / 2;
    if (half > 0 && Math.abs(units - half) < 0.02) {
      return formatPortion({ food: food as Food, grams: Math.round(grams), units: half } as Portion);
    }
  }
  return `${Math.round(grams).toLocaleString("es-AR")} g`;
}
