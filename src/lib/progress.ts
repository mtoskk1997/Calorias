import type { Goal } from "./nutrition/config";

export interface WeighIn {
  day: string; // YYYY-MM-DD
  weightKg: number;
}

const dayNumber = (day: string) => Date.parse(`${day}T12:00:00Z`) / 86_400_000;

/** Un valor por día (el último cargado), ordenado por fecha. */
export function dailyWeights(points: { day: string; weightKg: number }[]): WeighIn[] {
  const byDay = new Map<string, number>();
  for (const p of points) byDay.set(p.day, p.weightKg);
  return [...byDay.entries()].map(([day, weightKg]) => ({ day, weightKg })).sort((a, b) => a.day.localeCompare(b.day));
}

export interface Trend {
  /** Cambio de peso por semana (kg), por regresión lineal: menos sensible a un pesaje aislado. */
  kgPerWeek: number;
  /** Peso de la recta de tendencia en el primer y último día. */
  start: WeighIn;
  end: WeighIn;
  spanDays: number;
  n: number;
}

export function trend(points: WeighIn[]): Trend | null {
  if (points.length < 2) return null;
  const xs = points.map((p) => dayNumber(p.day));
  const ys = points.map((p) => p.weightKg);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  if (den === 0) return null;
  const slope = num / den; // kg por día
  const at = (x: number) => Math.round((my + slope * (x - mx)) * 10) / 10;
  const first = points[0].day;
  const last = points[points.length - 1].day;
  return {
    kgPerWeek: Math.round(slope * 7 * 100) / 100,
    start: { day: first, weightKg: at(xs[0]) },
    end: { day: last, weightKg: at(xs[xs.length - 1]) },
    spanDays: Math.round(xs[xs.length - 1] - xs[0]),
    n: points.length,
  };
}

export type ProgressStatus =
  | "not_enough_data"
  | "on_track"
  | "too_slow" // avanza menos de lo esperado hacia el objetivo
  | "too_fast" // avanza más rápido de lo recomendable
  | "eating_over"; // el problema es que come más que la meta, no el plan

export interface Evaluation {
  status: ProgressStatus;
  trend: Trend | null;
  /** Ajuste sugerido a la meta diaria (kcal). 0 = ninguno. */
  suggestedAdjustKcal: number;
  /** Para "not_enough_data": cuántos días/pesajes faltan. */
  missingDays: number;
  missingWeighIns: number;
}

export interface EvaluationInput {
  weighIns: WeighIn[];
  today: string;
  /** Día en que empezó el objetivo actual. */
  goalSince: string;
  goal: Goal;
  /** Rango esperado de cambio semanal (kg). */
  expected: [number, number];
  currentAdjustKcal: number;
  settings: { minDays: number; windowDays: number; minWeighIns: number; stepKcal: number; maxTotalKcal: number };
  /** Registro de comidas en la ventana, si hay. */
  intake?: { loggedDays: number; avgKcal: number; targetKcal: number };
}

/** Margen (kg/semana) para no reaccionar al ruido de la balanza. */
const TOLERANCE = 0.1;

export function evaluateProgress(i: EvaluationInput): Evaluation {
  const s = i.settings;
  const daysOnGoal = Math.round(dayNumber(i.today) - dayNumber(i.goalSince));
  const from = Math.max(dayNumber(i.today) - s.windowDays, dayNumber(i.goalSince));
  const window = i.weighIns.filter((p) => dayNumber(p.day) >= from && p.day <= i.today);
  const t = trend(window);

  const missingDays = Math.max(0, s.minDays - daysOnGoal);
  const missingWeighIns = Math.max(0, s.minWeighIns - window.length);
  if (missingDays > 0 || missingWeighIns > 0 || !t || t.spanDays < 7) {
    return { status: "not_enough_data", trend: t, suggestedAdjustKcal: 0, missingDays, missingWeighIns };
  }

  const [lo, hi] = i.expected;
  // Por encima del rango: sube de más / baja de menos → menos kcal. Por debajo: al revés.
  const direction = t.kgPerWeek > hi + TOLERANCE ? -1 : t.kgPerWeek < lo - TOLERANCE ? 1 : 0;
  if (direction === 0) return { status: "on_track", trend: t, suggestedAdjustKcal: 0, missingDays: 0, missingWeighIns: 0 };

  // ¿Avanza poco o demasiado hacia su objetivo? En volumen, "bajar kcal" es frenar; en déficit es acelerar.
  const wantsGain = i.goal === "bulk";
  const status: ProgressStatus = (direction === -1) === wantsGain ? "too_fast" : "too_slow";

  // Si registró comidas y está comiendo bastante más que la meta, el ajuste no es la solución.
  const days = Math.min(s.windowDays, Math.max(1, daysOnGoal));
  if (
    direction === -1 &&
    i.intake &&
    i.intake.loggedDays >= days * 0.5 &&
    i.intake.avgKcal > i.intake.targetKcal * 1.1
  ) {
    return { status: "eating_over", trend: t, suggestedAdjustKcal: 0, missingDays: 0, missingWeighIns: 0 };
  }

  const next = Math.max(-s.maxTotalKcal, Math.min(s.maxTotalKcal, i.currentAdjustKcal + direction * s.stepKcal));
  return { status, trend: t, suggestedAdjustKcal: next - i.currentAdjustKcal, missingDays: 0, missingWeighIns: 0 };
}
