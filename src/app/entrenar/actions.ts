"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { activityLog, profile, workout, workoutSet } from "@/db/schema";
import { addDays, APP_TIMEZONE, isIsoDay, todayIn } from "@/lib/date";
import { normalizeDecimal } from "@/lib/decimal";
import { computeActivity, INTENSITIES } from "@/lib/training/activities";
import { isRoutineKey, ROUTINES } from "@/lib/training/routines";
import { parseWorkoutForm } from "@/lib/training/workout-form";
import { getLatestMeasurement, getProfile } from "@/server/profile";
import { requireUser } from "@/server/session";

export async function chooseRoutine(formData: FormData) {
  const user = await requireUser();
  const key = formData.get("routine");
  if (!isRoutineKey(key)) return;
  await db.update(profile).set({ routine: key, updatedAt: new Date() }).where(eq(profile.userId, user.id));
  revalidatePath("/entrenar");
}

const headerSchema = z.object({
  day: z.string().refine(isIsoDay, "Elegí la fecha"),
  routine: z.string().refine(isRoutineKey),
  routineDay: z.string().min(1),
  minutes: z.preprocess(normalizeDecimal, z.coerce.number({ message: "Ingresá cuántos minutos entrenaste" }).positive("Ingresá cuántos minutos entrenaste").max(300, "Revisá los minutos")),
  intensity: z.enum(INTENSITIES).default("moderate"),
});

export type SaveWorkoutState = { error?: string };

export async function saveWorkout(_prev: SaveWorkoutState, formData: FormData): Promise<SaveWorkoutState> {
  const user = await requireUser();
  const form = Object.fromEntries(formData);
  const h = headerSchema.safeParse(form);
  if (!h.success) return { error: h.error.issues[0]?.message ?? "Revisá los datos" };
  const { day, minutes, intensity } = h.data;
  if (day > addDays(todayIn(APP_TIMEZONE), 1)) return { error: "No se puede registrar un día futuro" };

  const routine = ROUTINES[h.data.routine as keyof typeof ROUTINES];
  const routineDay = routine.days.find((d) => d.key === h.data.routineDay);
  if (!routineDay) return { error: "Ese día no es de la rutina" };

  const parsed = parseWorkoutForm(form, routineDay);
  if (!parsed.ok) return { error: parsed.error };

  const [profileRow, measurement] = await Promise.all([getProfile(user.id), getLatestMeasurement(user.id)]);
  if (!profileRow || !measurement) return { error: "Completá tus datos primero" };
  const a = computeActivity({ type: "gym", minutes, intensity }, measurement.weightKg, profileRow.heightCm);

  await db.transaction(async (tx) => {
    // El entrenamiento cuenta como actividad: suma kcal y un día de gimnasio en /hoy.
    const [act] = await tx
      .insert(activityLog)
      .values({ userId: user.id, day, type: "gym", intensity, minutes: a.minutes, met: a.met, kcal: a.kcal })
      .returning({ id: activityLog.id });
    const [w] = await tx
      .insert(workout)
      .values({ userId: user.id, day, routine: h.data.routine, routineDay: routineDay.key, minutes: a.minutes, activityLogId: act.id })
      .returning({ id: workout.id });
    await tx.insert(workoutSet).values(parsed.sets.map((s) => ({ ...s, workoutId: w.id, userId: user.id })));
  });

  revalidatePath("/entrenar");
  revalidatePath("/hoy");
  redirect("/entrenar?guardado=1");
}

export async function deleteWorkout(formData: FormData) {
  const user = await requireUser();
  const id = z.coerce.number().int().positive().parse(formData.get("id"));
  await db.transaction(async (tx) => {
    // Filtra por usuario: nadie borra registros ajenos.
    const [w] = await tx
      .delete(workout)
      .where(and(eq(workout.id, id), eq(workout.userId, user.id)))
      .returning({ activityLogId: workout.activityLogId });
    if (w?.activityLogId) {
      await tx.delete(activityLog).where(and(eq(activityLog.id, w.activityLogId), eq(activityLog.userId, user.id)));
    }
  });
  revalidatePath("/entrenar");
  revalidatePath("/hoy");
}
