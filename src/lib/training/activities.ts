import { caloriesFromMet } from "./met";

/**
 * Tipos de actividad con valores MET del Compendium of Physical Activities (2011/2024).
 * Las kcal son estimaciones con error típico de ±15–25 %.
 */
export const ACTIVITY_TYPES = ["steps", "walk", "run", "bike", "gym", "functional", "sport", "swim"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const INTENSITIES = ["light", "moderate", "vigorous"] as const;
export type Intensity = (typeof INTENSITIES)[number];

interface ActivityDef {
  label: string;
  /** MET por intensidad. */
  met: Record<Intensity, number>;
  intensityLabels: Record<Intensity, string>;
  /** Acepta distancia (km) para calcular la intensidad por velocidad. */
  distance?: boolean;
  /** Cuenta como sesión de gimnasio para la meta semanal. */
  gymSession?: boolean;
}

export const ACTIVITIES: Record<Exclude<ActivityType, "steps">, ActivityDef> = {
  walk: {
    label: "Caminata",
    met: { light: 2.8, moderate: 3.5, vigorous: 4.3 },
    intensityLabels: { light: "Tranquila (~3 km/h)", moderate: "Normal (~5 km/h)", vigorous: "Rápida (~5,5–6 km/h)" },
    distance: true,
  },
  run: {
    label: "Trote o carrera",
    met: { light: 7.0, moderate: 8.3, vigorous: 10.0 },
    intensityLabels: { light: "Trote suave", moderate: "Trote (~8 km/h)", vigorous: "Carrera (~10 km/h)" },
    distance: true,
  },
  bike: {
    label: "Bicicleta",
    met: { light: 4.0, moderate: 6.8, vigorous: 8.0 },
    intensityLabels: { light: "Paseo", moderate: "Moderada (16–19 km/h)", vigorous: "Intensa (19–22 km/h)" },
  },
  gym: {
    label: "Gimnasio (pesas)",
    met: { light: 3.0, moderate: 3.5, vigorous: 6.0 },
    intensityLabels: { light: "Liviano", moderate: "Moderado", vigorous: "Intenso (poco descanso)" },
    gymSession: true,
  },
  functional: {
    label: "Funcional, clase o HIIT",
    met: { light: 4.0, moderate: 5.5, vigorous: 8.0 },
    intensityLabels: { light: "Liviano", moderate: "Moderado", vigorous: "Intenso" },
    gymSession: true,
  },
  sport: {
    label: "Fútbol u otro deporte",
    met: { light: 5.0, moderate: 7.0, vigorous: 10.0 },
    intensityLabels: { light: "Recreativo tranquilo", moderate: "Recreativo", vigorous: "Competitivo" },
  },
  swim: {
    label: "Natación",
    met: { light: 5.0, moderate: 5.8, vigorous: 9.8 },
    intensityLabels: { light: "Tranquila", moderate: "Moderada", vigorous: "Intensa" },
  },
};

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  steps: "Pasos del día",
  ...Object.fromEntries(Object.entries(ACTIVITIES).map(([k, v]) => [k, v.label])),
} as Record<ActivityType, string>;

/** MET de caminar o correr según la velocidad (km/h), interpolando valores del Compendium. */
export function metFromSpeed(type: "walk" | "run", kmh: number): number {
  const table: [number, number][] =
    type === "walk"
      ? [[3.2, 2.8], [4.0, 3.0], [4.8, 3.5], [5.6, 4.3], [6.4, 5.0], [7.2, 7.0]]
      : [[6.4, 6.0], [8.0, 8.3], [9.7, 9.8], [11.3, 11.0], [12.9, 11.8], [14.5, 12.8]];
  if (kmh <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [x0, y0] = table[i - 1];
    const [x1, y1] = table[i];
    if (kmh <= x1) return Math.round((y0 + ((kmh - x0) / (x1 - x0)) * (y1 - y0)) * 10) / 10;
  }
  return table[table.length - 1][1];
}

/**
 * kcal netas: se descuenta 1 MET (lo que el cuerpo gasta igual en reposo), porque eso ya está
 * en el metabolismo basal del plan. Es lo que corresponde sumar al balance.
 */
export function netKcal(met: number, weightKg: number, minutes: number): number {
  return Math.max(0, Math.round(caloriesFromMet(met - 1, weightKg, minutes)));
}

/** Largo de paso estimado (km) según la altura: ~41,5 % de la altura. */
export const strideKm = (heightCm: number) => (heightCm * 0.415) / 100_000;

/** Pasos → minutos de caminata normal (~4,8 km/h). */
export function stepsToMinutes(steps: number, heightCm: number): number {
  return ((steps * strideKm(heightCm)) / 4.8) * 60;
}

export interface ActivityInput {
  type: ActivityType;
  minutes?: number;
  distanceKm?: number;
  steps?: number;
  intensity?: Intensity;
}

export interface ActivityResult {
  met: number;
  minutes: number;
  kcal: number;
}

/** Calcula MET, minutos y kcal netas de una actividad. */
export function computeActivity(a: ActivityInput, weightKg: number, heightCm: number): ActivityResult {
  if (a.type === "steps") {
    const minutes = stepsToMinutes(a.steps ?? 0, heightCm);
    const met = 3.5;
    return { met, minutes: Math.round(minutes), kcal: netKcal(met, weightKg, minutes) };
  }
  const def = ACTIVITIES[a.type];
  const minutes = a.minutes ?? 0;
  const met =
    def.distance && a.distanceKm && minutes > 0
      ? metFromSpeed(a.type as "walk" | "run", a.distanceKm / (minutes / 60))
      : def.met[a.intensity ?? "moderate"];
  return { met, minutes: Math.round(minutes), kcal: netKcal(met, weightKg, minutes) };
}

/** Minutos de caminata rápida para quemar `kcal` (para compensar un exceso). */
export function walkMinutesToBurn(kcal: number, weightKg: number): number {
  const perMinute = ((ACTIVITIES.walk.met.vigorous - 1) * weightKg) / 60;
  return Math.ceil(kcal / perMinute / 5) * 5;
}

/** kcal netas de una cantidad de pasos. */
export function stepsKcal(steps: number, weightKg: number, heightCm: number): number {
  return computeActivity({ type: "steps", steps }, weightKg, heightCm).kcal;
}

export const isGymSession = (type: ActivityType) => type !== "steps" && !!ACTIVITIES[type].gymSession;

/** Lunes de la semana del día dado (YYYY-MM-DD). */
export function weekStart(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // lunes = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}
