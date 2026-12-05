import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { workout, workoutSet } from "@/db/schema";
import { defaultRoutine, type ExerciseKey, isRoutineKey, type RoutineKey, type SetLog } from "@/lib/training/routines";

export type WorkoutRow = typeof workout.$inferSelect;
export type WorkoutSetRow = typeof workoutSet.$inferSelect;

/** Rutina del usuario: la elegida o la sugerida por los días de gimnasio del plan. */
export function resolveRoutine(chosen: string | null, gymDays: number): { key: RoutineKey; suggested: RoutineKey } {
  const suggested = defaultRoutine(gymDays);
  return { key: isRoutineKey(chosen) ? chosen : suggested, suggested };
}

/** Último entrenamiento hecho con esa rutina (para saber qué día toca). */
export async function getLastWorkout(userId: string, routine: RoutineKey) {
  const [w] = await db
    .select()
    .from(workout)
    .where(and(eq(workout.userId, userId), eq(workout.routine, routine)))
    .orderBy(desc(workout.day), desc(workout.id))
    .limit(1);
  return w ?? null;
}

/** Series del último entrenamiento en que se hizo cada ejercicio. */
export async function getLastSets(userId: string, exercises: ExerciseKey[]): Promise<Map<ExerciseKey, { day: string; sets: SetLog[] }>> {
  const result = new Map<ExerciseKey, { day: string; sets: SetLog[] }>();
  if (exercises.length === 0) return result;
  const rows = await db
    .select({ workoutId: workoutSet.workoutId, day: workout.day, exercise: workoutSet.exercise, reps: workoutSet.reps, weightKg: workoutSet.weightKg })
    .from(workoutSet)
    .innerJoin(workout, eq(workout.id, workoutSet.workoutId))
    .where(and(eq(workoutSet.userId, userId), inArray(workoutSet.exercise, exercises)))
    .orderBy(desc(workout.day), desc(workoutSet.workoutId), workoutSet.setNo)
    .limit(1000);
  const workoutOf = new Map<string, number>();
  for (const r of rows) {
    const key = r.exercise as ExerciseKey;
    if (!workoutOf.has(key)) workoutOf.set(key, r.workoutId);
    if (workoutOf.get(key) !== r.workoutId) continue;
    const entry = result.get(key) ?? { day: r.day, sets: [] };
    entry.sets.push({ reps: r.reps, weightKg: r.weightKg });
    result.set(key, entry);
  }
  return result;
}

/** Últimos entrenamientos con sus series. */
export async function listWorkouts(userId: string, limit = 10) {
  const workouts = await db
    .select()
    .from(workout)
    .where(eq(workout.userId, userId))
    .orderBy(desc(workout.day), desc(workout.id))
    .limit(limit);
  if (workouts.length === 0) return [];
  const sets = await db
    .select()
    .from(workoutSet)
    .where(and(eq(workoutSet.userId, userId), inArray(workoutSet.workoutId, workouts.map((w) => w.id))))
    .orderBy(workoutSet.slot, workoutSet.setNo);
  return workouts.map((w) => ({ ...w, sets: sets.filter((s) => s.workoutId === w.id) }));
}
