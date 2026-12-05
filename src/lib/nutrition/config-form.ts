import { GOALS, type NutritionConfig } from "./config";

/** Filas de comidas en el formulario (las vacías se ignoran). */
export const MAX_MEALS = 6;

/** Aplana la configuración a pares campo → valor para un formulario HTML. */
export function configToForm(c: NutritionConfig): Record<string, string> {
  const f: Record<string, string> = {};
  for (const sex of ["male", "female"] as const) {
    for (const [k, v] of Object.entries(c.goalThresholds[sex])) f[`goalThresholds.${sex}.${k}`] = String(v);
    f[`minCalories.${sex}`] = String(c.minCalories[sex]);
  }
  for (const g of GOALS) {
    f[`calorieAdjustmentPct.${g}`] = String(c.calorieAdjustmentPct[g]);
    f[`expectedWeeklyChangePct.${g}.0`] = String(c.expectedWeeklyChangePct[g][0]);
    f[`expectedWeeklyChangePct.${g}.1`] = String(c.expectedWeeklyChangePct[g][1]);
    const a = c.activity[g];
    f[`activity.${g}.stepsEnabled`] = a.steps ? "on" : "";
    f[`activity.${g}.steps.0`] = a.steps ? String(a.steps[0]) : "";
    f[`activity.${g}.steps.1`] = a.steps ? String(a.steps[1]) : "";
    f[`activity.${g}.gymDays.0`] = String(a.gymDays[0]);
    f[`activity.${g}.gymDays.1`] = String(a.gymDays[1]);
  }
  f["protein.gPerKgLeanDeficit"] = String(c.protein.gPerKgLeanDeficit);
  f["protein.gPerKgLeanSurplus"] = String(c.protein.gPerKgLeanSurplus);
  f["fat.gPerKgBody"] = String(c.fat.gPerKgBody);
  f["fat.minPctCalories"] = String(c.fat.minPctCalories);
  for (let i = 0; i < MAX_MEALS; i++) {
    const m = c.meals[i];
    f[`meals.${i}.name`] = m?.name ?? "";
    f[`meals.${i}.kind`] = m?.kind ?? "main";
    f[`meals.${i}.pct`] = m ? String(m.pct) : "";
  }
  f.addedFatSharePct = String(c.addedFatSharePct);
  f.vegetablesMinG = String(c.vegetablesMinG);
  f.proteinEvenPct = String(c.proteinEvenPct);
  return f;
}

/** Inverso de `configToForm`. Devuelve un objeto sin validar: pasarlo por `nutritionConfigSchema`. */
export function formToConfig(get: (key: string) => string | null | undefined): unknown {
  // Acepta coma decimal. Vacío → NaN para que la validación lo marque.
  const n = (key: string) => {
    const raw = (get(key) ?? "").trim().replace(",", ".");
    return raw === "" ? Number.NaN : Number(raw);
  };
  const pair = (key: string) => [n(`${key}.0`), n(`${key}.1`)];
  const byGoal = <T>(fn: (g: (typeof GOALS)[number]) => T) =>
    Object.fromEntries(GOALS.map((g) => [g, fn(g)]));
  const thresholds = (sex: string) => ({
    bulkBelow: n(`goalThresholds.${sex}.bulkBelow`),
    recompBelow: n(`goalThresholds.${sex}.recompBelow`),
    cutBelow: n(`goalThresholds.${sex}.cutBelow`),
  });

  return {
    goalThresholds: { male: thresholds("male"), female: thresholds("female") },
    calorieAdjustmentPct: byGoal((g) => n(`calorieAdjustmentPct.${g}`)),
    expectedWeeklyChangePct: byGoal((g) => pair(`expectedWeeklyChangePct.${g}`)),
    minCalories: { male: n("minCalories.male"), female: n("minCalories.female") },
    protein: {
      gPerKgLeanDeficit: n("protein.gPerKgLeanDeficit"),
      gPerKgLeanSurplus: n("protein.gPerKgLeanSurplus"),
    },
    fat: { gPerKgBody: n("fat.gPerKgBody"), minPctCalories: n("fat.minPctCalories") },
    meals: Array.from({ length: MAX_MEALS }, (_, i) => i)
      .filter((i) => (get(`meals.${i}.name`) ?? "").trim() !== "" || (get(`meals.${i}.pct`) ?? "").trim() !== "")
      .map((i) => ({
        name: (get(`meals.${i}.name`) ?? "").trim(),
        kind: get(`meals.${i}.kind`) === "snack" ? "snack" : "main",
        pct: n(`meals.${i}.pct`),
      })),
    addedFatSharePct: n("addedFatSharePct"),
    vegetablesMinG: n("vegetablesMinG"),
    proteinEvenPct: n("proteinEvenPct"),
    activity: byGoal((g) => ({
      steps: get(`activity.${g}.stepsEnabled`) === "on" ? pair(`activity.${g}.steps`) : null,
      gymDays: pair(`activity.${g}.gymDays`),
    })),
  };
}
