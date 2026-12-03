export type Sex = "male" | "female";

export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";

/** Factores de actividad estándar aplicados sobre el metabolismo basal. */
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export interface BodyData {
  sex: Sex;
  age: number;
  weightKg: number;
  heightCm: number;
  /** Porcentaje de grasa corporal (0–100). Opcional. */
  bodyFatPct?: number;
}

export function leanMassKg(weightKg: number, bodyFatPct: number): number {
  return weightKg * (1 - bodyFatPct / 100);
}

/** Katch-McArdle: usa masa magra, más preciso cuando se conoce el % de grasa. */
export function bmrKatchMcArdle(weightKg: number, bodyFatPct: number): number {
  return 370 + 21.6 * leanMassKg(weightKg, bodyFatPct);
}

/** Mifflin-St Jeor: respaldo cuando no hay % de grasa. */
export function bmrMifflinStJeor({ sex, age, weightKg, heightCm }: BodyData): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === "male" ? base + 5 : base - 161;
}

export function bmr(data: BodyData): number {
  return data.bodyFatPct != null
    ? bmrKatchMcArdle(data.weightKg, data.bodyFatPct)
    : bmrMifflinStJeor(data);
}

/** Gasto energético total diario (calorías de mantenimiento). */
export function tdee(data: BodyData, activity: ActivityLevel): number {
  return bmr(data) * ACTIVITY_FACTORS[activity];
}
