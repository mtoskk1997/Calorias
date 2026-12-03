import type { ActivityLevel } from "./energy";

export const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; hint: string }> = {
  sedentary: { label: "Sedentario", hint: "Trabajo sentado y casi sin ejercicio" },
  light: { label: "Liviano", hint: "Ejercicio 1–3 días por semana" },
  moderate: { label: "Moderado", hint: "Ejercicio 3–5 días por semana" },
  active: { label: "Activo", hint: "Ejercicio intenso 6–7 días por semana" },
  very_active: { label: "Muy activo", hint: "Trabajo físico pesado o doble turno de entrenamiento" },
};
