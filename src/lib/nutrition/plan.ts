import type { Goal, NutritionConfig } from "./config";
import { type ActivityLevel, type BodyData, bmr, leanMassKg, tdee } from "./energy";

/**
 * Estimación de % de grasa por IMC (Deurenberg, 1991). Error típico ±4–5 puntos:
 * solo se usa si el usuario no cargó su % de grasa.
 */
export function estimateBodyFatPct({ sex, age, weightKg, heightCm }: Omit<BodyData, "bodyFatPct">): number {
  const bmi = weightKg / (heightCm / 100) ** 2;
  return 1.2 * bmi + 0.23 * age - 10.8 * (sex === "male" ? 1 : 0) - 5.4;
}

export function recommendGoal(sex: BodyData["sex"], bodyFatPct: number, config: NutritionConfig): Goal {
  const t = config.goalThresholds[sex];
  if (bodyFatPct < t.bulkBelow) return "bulk";
  if (bodyFatPct < t.recompBelow) return "recomp";
  if (bodyFatPct < t.cutBelow) return "cut";
  return "aggressive_cut";
}

const GOAL_ORDER: Goal[] = ["bulk", "recomp", "cut", "aggressive_cut"];

/** Aviso si el objetivo elegido se aleja del recomendado. */
export function goalWarning(chosen: Goal, recommended: Goal, bodyFatPct: number): string | null {
  if (chosen === recommended) return null;
  const diff = GOAL_ORDER.indexOf(chosen) - GOAL_ORDER.indexOf(recommended);
  const pct = Math.round(bodyFatPct);
  if (chosen === "bulk")
    return `Con ${pct} % de grasa, hacer volumen te va a sumar más grasa que músculo.`;
  if (diff > 0)
    return `Con ${pct} % de grasa, un déficit más fuerte que el recomendado aumenta el riesgo de perder músculo.`;
  return `Con ${pct} % de grasa, este objetivo va a ser más lento para bajar grasa que el recomendado.`;
}

export interface PlanInput extends BodyData {
  activity: ActivityLevel;
  /** Objetivo elegido por el usuario. Si falta, se usa el recomendado. */
  goal?: Goal;
  /** Ajuste manual acumulado (kcal) por la evaluación del progreso real. */
  adjustKcal?: number;
}

export interface PlanResult {
  bodyFatPct: number;
  bodyFatEstimated: boolean;
  leanMassKg: number;
  bmr: number;
  maintenanceKcal: number;
  recommendedGoal: Goal;
  goal: Goal;
  warning: string | null;
  targetKcal: number;
  /** true si el objetivo calórico se subió para no quedar por debajo del mínimo seguro. */
  hitCalorieFloor: boolean;
  proteinG: number;
  fatG: number;
  carbsG: number;
  expectedWeeklyChangeKg: [number, number];
  activity: NutritionConfig["activity"][Goal];
}

const round10 = (n: number) => Math.round(n / 10) * 10;
const round1 = (n: number) => Math.round(n * 10) / 10;

export function buildPlan(input: PlanInput, config: NutritionConfig): PlanResult {
  const bodyFatEstimated = input.bodyFatPct == null;
  const bodyFatPct = input.bodyFatPct ?? estimateBodyFatPct(input);
  const body: BodyData = { ...input, bodyFatPct };

  const basal = bmr(body);
  const maintenance = tdee(body, input.activity);
  const recommendedGoal = recommendGoal(input.sex, bodyFatPct, config);
  const goal = input.goal ?? recommendedGoal;

  const raw = maintenance * (1 + config.calorieAdjustmentPct[goal] / 100) + (input.adjustKcal ?? 0);
  const floor = Math.max(basal, config.minCalories[input.sex]);
  const hitCalorieFloor = raw < floor;
  const targetKcal = round10(Math.max(raw, floor));

  const lean = leanMassKg(input.weightKg, bodyFatPct);
  const proteinPerKg =
    goal === "bulk" ? config.protein.gPerKgLeanSurplus : config.protein.gPerKgLeanDeficit;
  const proteinG = Math.round(lean * proteinPerKg);
  const fatG = Math.round(
    Math.max(input.weightKg * config.fat.gPerKgBody, (targetKcal * config.fat.minPctCalories) / 100 / 9),
  );
  const carbsG = Math.max(0, Math.round((targetKcal - proteinG * 4 - fatG * 9) / 4));

  const [lo, hi] = config.expectedWeeklyChangePct[goal];

  return {
    bodyFatPct: round1(bodyFatPct),
    bodyFatEstimated,
    leanMassKg: round1(lean),
    bmr: Math.round(basal),
    maintenanceKcal: round10(maintenance),
    recommendedGoal,
    goal,
    warning: goalWarning(goal, recommendedGoal, bodyFatPct),
    targetKcal,
    hitCalorieFloor,
    proteinG,
    fatG,
    carbsG,
    expectedWeeklyChangeKg: [round1((input.weightKg * lo) / 100), round1((input.weightKg * hi) / 100)],
    activity: config.activity[goal],
  };
}

export function ageFromBirthDate(birthDate: Date, today = new Date()): number {
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
  return age;
}

/** Texto del cambio de peso esperado por semana, a partir del rango en kg (negativo = bajar). */
export function describeWeeklyChange([lo, hi]: [number, number]): string {
  const f = (n: number) => Math.abs(n).toLocaleString("es-AR");
  if (lo === 0 && hi === 0) return "Peso estable.";
  if (hi <= 0) {
    return hi === 0
      ? `Peso estable o bajando hasta ${f(lo)} kg por semana.`
      : `Bajar entre ${f(hi)} y ${f(lo)} kg por semana.`;
  }
  if (lo >= 0) {
    return lo === 0
      ? `Peso estable o subiendo hasta ${f(hi)} kg por semana.`
      : `Subir entre ${f(lo)} y ${f(hi)} kg por semana.`;
  }
  return `Entre bajar ${f(lo)} y subir ${f(hi)} kg por semana.`;
}
