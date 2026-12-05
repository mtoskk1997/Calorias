import { z } from "zod";

export const GOALS = ["bulk", "recomp", "cut", "aggressive_cut"] as const;
export type Goal = (typeof GOALS)[number];

export const GOAL_LABELS: Record<Goal, string> = {
  bulk: "Volumen",
  recomp: "Recomposición",
  cut: "Déficit moderado",
  aggressive_cut: "Déficit agresivo",
};

/** Cortes de % de grasa: por debajo de `bulkBelow` → volumen, etc. Por encima de `cutBelow` → déficit agresivo. */
const thresholds = z
  .object({
    bulkBelow: z.number().min(3).max(60),
    recompBelow: z.number().min(3).max(60),
    cutBelow: z.number().min(3).max(60),
  })
  .refine((t) => t.bulkBelow < t.recompBelow && t.recompBelow < t.cutBelow, {
    message: "Los cortes de % de grasa tienen que ser crecientes",
  });

const range = z
  .tuple([z.number(), z.number()])
  .refine(([a, b]) => a <= b, { message: "El mínimo no puede superar al máximo" });

const activity = z
  .object({
    /** null = caminata libre, sin meta de pasos. */
    steps: z.tuple([z.number().int().min(0).max(40000), z.number().int().min(0).max(40000)]).nullable(),
    gymDays: z.tuple([z.number().int().min(0).max(7), z.number().int().min(0).max(7)]),
  })
  .refine((a) => (a.steps ? a.steps[0] <= a.steps[1] : true) && a.gymDays[0] <= a.gymDays[1], {
    message: "El mínimo no puede superar al máximo",
  });

export const MEAL_KINDS = ["main", "snack"] as const;
export type MealKind = (typeof MEAL_KINDS)[number];
export const MEAL_KIND_LABELS: Record<MealKind, string> = {
  main: "Comida principal",
  snack: "Desayuno o merienda",
};

const meal = z.object({
  name: z.string().trim().min(1, "Poné un nombre a la comida").max(30),
  kind: z.enum(MEAL_KINDS),
  /** % de las calorías y macros del día. */
  pct: z.number().min(5).max(70),
});

export const DEFAULT_MEALS: z.infer<typeof meal>[] = [
  { name: "Desayuno", kind: "snack", pct: 25 },
  { name: "Almuerzo", kind: "main", pct: 30 },
  { name: "Merienda", kind: "snack", pct: 15 },
  { name: "Cena", kind: "main", pct: 30 },
];

export const nutritionConfigSchema = z.object({
  goalThresholds: z.object({ male: thresholds, female: thresholds }),
  /** Ajuste sobre las calorías de mantenimiento, en %. */
  calorieAdjustmentPct: z.object({
    bulk: z.number().min(0).max(25),
    recomp: z.number().min(-20).max(5),
    cut: z.number().min(-35).max(0),
    aggressive_cut: z.number().min(-40).max(0),
  }),
  /** Cambio de peso esperado por semana, en % del peso corporal (negativo = bajar). */
  expectedWeeklyChangePct: z.object({
    bulk: range,
    recomp: range,
    cut: range,
    aggressive_cut: range,
  }),
  minCalories: z.object({
    male: z.number().int().min(800).max(3000),
    female: z.number().int().min(800).max(3000),
  }),
  protein: z.object({
    /** g por kg de masa magra en déficit y recomposición. */
    gPerKgLeanDeficit: z.number().min(1).max(4),
    /** g por kg de masa magra en volumen. */
    gPerKgLeanSurplus: z.number().min(1).max(4),
  }),
  fat: z.object({
    gPerKgBody: z.number().min(0.3).max(2),
    minPctCalories: z.number().min(10).max(40),
  }),
  activity: z.object({ bulk: activity, recomp: activity, cut: activity, aggressive_cut: activity }),
  // Campos agregados después: tienen valor por defecto para que las versiones guardadas antes sigan valiendo.
  meals: z
    .array(meal)
    .min(2, "Tiene que haber al menos 2 comidas")
    .max(6, "Como máximo 6 comidas")
    .refine((m) => Math.abs(m.reduce((a, x) => a + x.pct, 0) - 100) < 0.5, {
      message: "Los porcentajes de las comidas tienen que sumar 100",
    })
    .default(DEFAULT_MEALS),
  /** % de las grasas de cada comida que se cubre con alimentos del grupo grasas (aceite, palta…). El resto lo aportan las proteínas y los carbohidratos. */
  addedFatSharePct: z.number().min(0).max(100).default(50),
  /** Mínimo de verduras por comida principal, en gramos. */
  vegetablesMinG: z.number().int().min(0).max(1000).default(150),
  /**
   * % de la proteína del día que se reparte en partes iguales entre las comidas; el resto sigue el %
   * de calorías de cada comida. 0 = igual que las calorías. Los carbohidratos compensan las kcal.
   */
  proteinEvenPct: z.number().min(0).max(100).default(0),
  /** Evaluación del progreso con el peso real. */
  progress: z
    .object({
      /** Días mínimos con el plan antes de evaluar. */
      minDays: z.number().int().min(7).max(60),
      /** Ventana (días) para calcular el ritmo de cambio de peso. */
      windowDays: z.number().int().min(7).max(60),
      /** Pesajes mínimos dentro de la ventana. */
      minWeighIns: z.number().int().min(2).max(30),
      /** Cuánto se corrige la meta diaria por ajuste (kcal). */
      stepKcal: z.number().int().min(50).max(400),
      /** Ajuste acumulado máximo, en más o en menos (kcal). */
      maxTotalKcal: z.number().int().min(100).max(1000),
    })
    .default({ minDays: 14, windowDays: 21, minWeighIns: 4, stepKcal: 150, maxTotalKcal: 500 }),
});

export type NutritionConfig = z.infer<typeof nutritionConfigSchema>;
export type Meal = NutritionConfig["meals"][number];

export const DEFAULT_NUTRITION_CONFIG: NutritionConfig = {
  goalThresholds: {
    male: { bulkBelow: 12, recompBelow: 18, cutBelow: 25 },
    female: { bulkBelow: 20, recompBelow: 26, cutBelow: 33 },
  },
  calorieAdjustmentPct: { bulk: 10, recomp: -10, cut: -20, aggressive_cut: -25 },
  expectedWeeklyChangePct: {
    bulk: [0.25, 0.5],
    recomp: [-0.25, 0],
    cut: [-0.75, -0.5],
    aggressive_cut: [-1, -0.75],
  },
  minCalories: { male: 1500, female: 1200 },
  protein: { gPerKgLeanDeficit: 2.6, gPerKgLeanSurplus: 2.3 },
  fat: { gPerKgBody: 0.8, minPctCalories: 20 },
  activity: {
    bulk: { steps: null, gymDays: [4, 4] },
    recomp: { steps: [8000, 10000], gymDays: [3, 4] },
    cut: { steps: [8000, 10000], gymDays: [3, 4] },
    aggressive_cut: { steps: [8000, 10000], gymDays: [3, 4] },
  },
  meals: DEFAULT_MEALS,
  addedFatSharePct: 50,
  vegetablesMinG: 150,
  proteinEvenPct: 0,
  progress: { minDays: 14, windowDays: 21, minWeighIns: 4, stepKcal: 150, maxTotalKcal: 500 },
};

/** Completa con valores por defecto una configuración guardada con una versión anterior del esquema. */
export function normalizeConfig(stored: unknown): NutritionConfig {
  const parsed = nutritionConfigSchema.safeParse(stored);
  if (parsed.success) return parsed.data;
  // Si no valida (no debería pasar), se combinan los valores por defecto con lo guardado.
  const merged = nutritionConfigSchema.safeParse({ ...DEFAULT_NUTRITION_CONFIG, ...(stored as object) });
  return merged.success ? merged.data : DEFAULT_NUTRITION_CONFIG;
}
