import type { MealKind } from "./config";
import {
  carbGroupsFor,
  type Food,
  groupOptions,
  type Macros,
  type MealGroupOptions,
  suitsMeal,
} from "./exchanges";

export const ZERO: Macros = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };

export function sumMacros(items: Macros[]): Macros {
  return items.reduce(
    (a, i) => ({
      kcal: a.kcal + i.kcal,
      proteinG: a.proteinG + i.proteinG,
      carbsG: a.carbsG + i.carbsG,
      fatG: a.fatG + i.fatG,
    }),
    ZERO,
  );
}

/** Lo que falta para la meta (negativo = te pasaste). Redondeado. */
export function remainingMacros(target: Macros, consumed: Macros): Macros {
  return {
    kcal: Math.round(target.kcal - consumed.kcal),
    proteinG: Math.round(target.proteinG - consumed.proteinG),
    carbsG: Math.round(target.carbsG - consumed.carbsG),
    fatG: Math.round(target.fatG - consumed.fatG),
  };
}

/** Por debajo de esto no vale la pena sugerir completar (g). */
const MIN_TO_SUGGEST = { proteinG: 5, carbsG: 10, fatG: 4 } as const;

/**
 * Sugerencias para completar lo que falta de una comida. Las grasas se sugieren con lo que realmente
 * falta, porque lo ya elegido (huevo, carne) cuenta. No repite alimentos que ya están en el plato.
 */
export function suggestCompletions(
  remaining: Macros,
  foods: Food[],
  kind: MealKind,
  excludeFoodIds: number[] = [],
): MealGroupOptions[] {
  const available = foods.filter((f) => suitsMeal(f, kind) && !excludeFoodIds.includes(f.id));
  const groups: MealGroupOptions[] = [];
  if (remaining.proteinG >= MIN_TO_SUGGEST.proteinG)
    groups.push({ group: "protein", targetG: remaining.proteinG, options: groupOptions(available, ["protein"], "proteinG", remaining.proteinG) });
  if (remaining.carbsG >= MIN_TO_SUGGEST.carbsG)
    groups.push({ group: "carb", targetG: remaining.carbsG, options: groupOptions(available, carbGroupsFor(kind), "carbsG", remaining.carbsG) });
  if (remaining.fatG >= MIN_TO_SUGGEST.fatG)
    groups.push({ group: "fat", targetG: remaining.fatG, options: groupOptions(available, ["fat"], "fatG", remaining.fatG) });
  return groups;
}

export type DayStatus = "under" | "on_track" | "over";

/** Estado del día según las kcal: dentro de ±tolerancia es "en meta". */
export function dayStatus(target: number, consumed: number, tolerancePct = 5): DayStatus {
  const diff = ((consumed - target) / target) * 100;
  if (diff > tolerancePct) return "over";
  if (diff < -tolerancePct) return "under";
  return "on_track";
}
