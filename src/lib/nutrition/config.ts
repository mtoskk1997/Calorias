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
});

export type NutritionConfig = z.infer<typeof nutritionConfigSchema>;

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
};
