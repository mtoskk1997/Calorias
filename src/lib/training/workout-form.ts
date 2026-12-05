import { normalizeDecimal } from "../decimal";
import { exercise, isExerciseKey, type ExerciseKey, type RoutineDay } from "./routines";

/** Series extra que se pueden anotar además de las de la rutina. */
export const EXTRA_SETS = 1;

export interface ParsedSet {
  slot: number;
  exercise: ExerciseKey;
  setNo: number;
  reps: number;
  weightKg: number | null;
}

export type ParseResult = { ok: true; sets: ParsedSet[] } | { ok: false; error: string };

const fieldNames = {
  exercise: (slot: number) => `ex-${slot}`,
  reps: (slot: number, set: number) => `reps-${slot}-${set}`,
  kg: (slot: number, set: number) => `kg-${slot}-${set}`,
};
export const workoutField = fieldNames;

/**
 * Lee las series del formulario de entrenamiento. Campos: `ex-{i}` (ejercicio elegido en la fila i),
 * `reps-{i}-{n}` y `kg-{i}-{n}`.
 * Las series sin repeticiones se ignoran.
 */
export function parseWorkoutForm(form: Record<string, unknown>, day: RoutineDay): ParseResult {
  const str = (k: string) => {
    const v = form[k];
    return typeof v === "string" ? v.trim() : "";
  };
  const sets: ParsedSet[] = [];

  for (let i = 0; i < day.slots.length; i++) {
    const slot = day.slots[i];
    const key = str(fieldNames.exercise(i)) || slot.options[0];
    if (!isExerciseKey(key) || !slot.options.includes(key)) return { ok: false, error: "Elegí un ejercicio de la rutina" };
    const ex = exercise(key);

    for (let n = 0; n < slot.sets + EXTRA_SETS; n++) {
      const repsRaw = str(fieldNames.reps(i, n));
      const kgRaw = str(fieldNames.kg(i, n));
      // Sin repeticiones la serie no se hizo (el peso puede venir precargado con la sugerencia).
      if (!repsRaw) continue;
      const reps = Number(normalizeDecimal(repsRaw));
      if (!Number.isInteger(reps) || reps < 1 || reps > 100) {
        return { ok: false, error: `${ex.name}: revisá las repeticiones de la serie ${n + 1}` };
      }
      let weightKg: number | null = null;
      if (kgRaw) {
        weightKg = Number(normalizeDecimal(kgRaw));
        if (!Number.isFinite(weightKg) || weightKg < 0 || weightKg > 500) {
          return { ok: false, error: `${ex.name}: revisá los kg de la serie ${n + 1}` };
        }
        if (weightKg === 0) weightKg = null;
      } else if (!ex.bodyweight) {
        return { ok: false, error: `${ex.name}: completá los kg de la serie ${n + 1}` };
      }
      sets.push({ slot: i, exercise: key, setNo: n + 1, reps, weightKg });
    }
  }

  if (sets.length === 0) return { ok: false, error: "Anotá al menos una serie" };
  return { ok: true, sets };
}
