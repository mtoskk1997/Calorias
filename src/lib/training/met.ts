/** Calorías ≈ MET × peso (kg) × horas. Estimación con error típico de ±15–25 %. */
export function caloriesFromMet(met: number, weightKg: number, minutes: number): number {
  return met * weightKg * (minutes / 60);
}

/** Valores MET de referencia (Compendium of Physical Activities). */
export const MET = {
  walking_slow: 2.8, // ~3,2 km/h
  walking_moderate: 3.5, // ~4,8 km/h
  walking_brisk: 4.3, // ~5,6 km/h
  weight_training_moderate: 3.5,
  weight_training_vigorous: 6.0,
} as const;
