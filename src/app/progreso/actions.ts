"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { bodyMeasurement } from "@/db/schema";
import { APP_TIMEZONE, isIsoDay, todayIn } from "@/lib/date";
import { decimal, normalizeDecimal } from "@/lib/decimal";
import { createPlan, getLatestPlan } from "@/server/profile";
import { dayToTimestamp, getProgress } from "@/server/progress";
import { requireUser } from "@/server/session";

const weighInSchema = z.object({
  day: z.string().refine(isIsoDay, "Elegí una fecha válida"),
  weightKg: decimal("Ingresá tu peso").pipe(z.number().min(30, "Ingresá tu peso en kg, entre 30 y 300").max(300, "Ingresá tu peso en kg, entre 30 y 300")),
  bodyFatPct: z.preprocess(
    normalizeDecimal,
    z.coerce.number().min(3, "Ingresá un % entre 3 y 60").max(60, "Ingresá un % entre 3 y 60").optional(),
  ),
});

export type WeighInState = { error?: string; ok?: number };

export async function addWeighIn(_prev: WeighInState, formData: FormData): Promise<WeighInState> {
  const user = await requireUser();
  const parsed = weighInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { day, weightKg, bodyFatPct } = parsed.data;
  if (day > todayIn(APP_TIMEZONE)) return { error: "No se puede cargar un peso a futuro" };
  await db.insert(bodyMeasurement).values({
    userId: user.id,
    measuredAt: dayToTimestamp(day),
    weightKg,
    bodyFatPct: bodyFatPct ?? null,
  });
  revalidatePath("/progreso");
  return { ok: Date.now() };
}

/** Aplica el ajuste sugerido. Se recalcula en el servidor: no depende de lo que mande el formulario. */
export async function applyAdjustment() {
  const user = await requireUser();
  const progress = await getProgress(user.id);
  const delta = progress?.evaluation.suggestedAdjustKcal ?? 0;
  if (!progress || delta === 0) return;
  const prev = progress.plan.saved;
  await createPlan(user.id, prev.goal, { adjustKcal: prev.adjustKcal + delta });
  revalidatePath("/progreso");
  revalidatePath("/plan");
  revalidatePath("/hoy");
}

export async function resetAdjustment() {
  const user = await requireUser();
  const prev = await getLatestPlan(user.id);
  if (!prev) return;
  await createPlan(user.id, prev.goal, { adjustKcal: 0 });
  revalidatePath("/progreso");
  revalidatePath("/plan");
  revalidatePath("/hoy");
}

/** Recalcula el plan con el último peso (mismo objetivo y ajuste). */
export async function recalculateWithCurrentWeight() {
  const user = await requireUser();
  const prev = await getLatestPlan(user.id);
  if (!prev) return;
  await createPlan(user.id, prev.goal);
  revalidatePath("/progreso");
  revalidatePath("/plan");
  revalidatePath("/hoy");
}
