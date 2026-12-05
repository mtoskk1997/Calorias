"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { activityLog, mealLog } from "@/db/schema";
import { addDays, APP_TIMEZONE, isIsoDay, todayIn } from "@/lib/date";
import { decimal, normalizeDecimal } from "@/lib/decimal";
import { macrosFor } from "@/lib/nutrition/exchanges";
import { ACTIVITY_TYPES, computeActivity, INTENSITIES } from "@/lib/training/activities";
import { isPhotoMediaType, MAX_PHOTO_BYTES, type PhotoItem } from "@/lib/nutrition/photo";
import { getFood, listActiveFoods } from "@/server/foods";
import { analyzePlatePhoto, photoEnabled } from "@/server/photo";
import { getLatestMeasurement, getProfile } from "@/server/profile";
import { requireUser } from "@/server/session";

const addSchema = z.object({
  day: z.string().refine(isIsoDay),
  meal: z.string().trim().min(1).max(30),
  foodId: z.coerce.number().int().positive({ message: "Elegí un alimento" }),
  amount: decimal("Ingresá la cantidad").pipe(
    z.number().positive("Ingresá una cantidad mayor a 0").max(5000, "Revisá la cantidad"),
  ),
  unit: z.enum(["g", "unit"]).default("g"),
});

export type AddItemState = { error?: string; ok?: number };

export async function addMealItem(_prev: AddItemState, formData: FormData): Promise<AddItemState> {
  const user = await requireUser();
  const parsed = addSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisá los datos" };
  const { day, meal, foodId, amount, unit } = parsed.data;

  // No se registra a futuro (más allá de mañana, por diferencias de zona horaria).
  if (day > addDays(todayIn(APP_TIMEZONE), 1)) return { error: "No se puede registrar un día futuro" };

  const f = await getFood(foodId);
  if (!f) return { error: "Ese alimento ya no existe" };
  if (unit === "unit" && !f.unitG) return { error: "Ese alimento no tiene unidad: ingresá gramos" };
  const grams = Math.round((unit === "unit" ? amount * (f.unitG ?? 0) : amount) * 10) / 10;

  await db.insert(mealLog).values(mealLogRow(user.id, day, meal, f, grams));
  revalidatePath("/hoy");
  return { ok: Date.now() };
}

type FoodRow = NonNullable<Awaited<ReturnType<typeof getFood>>>;

/** Fila de meal_log con los valores calculados al registrar. */
function mealLogRow(userId: string, day: string, meal: string, f: FoodRow, grams: number) {
  const m = macrosFor(f, grams);
  return { userId, day, meal, foodId: f.id, foodName: f.name, grams, kcal: m.kcal, proteinG: m.proteinG, carbsG: m.carbsG, fatG: m.fatG };
}

// ── Foto del plato ──────────────────────────────────────────────────────

const photoMetaSchema = z.object({ day: z.string().refine(isIsoDay), meal: z.string().trim().min(1).max(30) });

export type AnalyzePhotoState = { error?: string; items?: PhotoItem[]; notes?: string; at?: number };

export async function analyzePhoto(formData: FormData): Promise<AnalyzePhotoState> {
  await requireUser();
  if (!photoEnabled()) return { error: "El análisis de fotos no está activado" };
  const meta = photoMetaSchema.safeParse(Object.fromEntries(formData));
  if (!meta.success) return { error: "Revisá los datos" };
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Elegí una foto" };
  if (!isPhotoMediaType(file.type)) return { error: "La foto tiene que ser JPG, PNG o WebP" };
  if (file.size > MAX_PHOTO_BYTES) return { error: "La foto es muy pesada" };

  const foods = await listActiveFoods();
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const r = await analyzePlatePhoto(base64, file.type, foods, meta.data.meal);
  if (!r.ok) return { error: r.error };
  return { items: r.items, notes: r.notes, at: Date.now() };
}

export type AddPhotoItemsState = { error?: string; ok?: number };

/** Registra los alimentos confirmados de la foto. Campos: count, use-i, food-i, grams-i. */
export async function addPhotoItems(_prev: AddPhotoItemsState, formData: FormData): Promise<AddPhotoItemsState> {
  const user = await requireUser();
  const meta = photoMetaSchema.safeParse(Object.fromEntries(formData));
  if (!meta.success) return { error: "Revisá los datos" };
  const { day, meal } = meta.data;
  if (day > addDays(todayIn(APP_TIMEZONE), 1)) return { error: "No se puede registrar un día futuro" };
  const count = Math.min(30, Number(formData.get("count")) || 0);

  const rows = [];
  for (let i = 0; i < count; i++) {
    if (formData.get(`use-${i}`) !== "on") continue;
    const foodId = Number(formData.get(`food-${i}`));
    const grams = Number(normalizeDecimal(String(formData.get(`grams-${i}`) ?? "")));
    if (!foodId) return { error: `Elegí el alimento de la fila ${i + 1} o desmarcala` };
    if (!Number.isFinite(grams) || grams <= 0 || grams > 5000) return { error: `Revisá los gramos de la fila ${i + 1}` };
    const f = await getFood(foodId);
    if (!f) return { error: `El alimento de la fila ${i + 1} ya no existe` };
    rows.push(mealLogRow(user.id, day, meal, f, Math.round(grams * 10) / 10));
  }
  if (rows.length === 0) return { error: "Marcá al menos un alimento" };
  await db.insert(mealLog).values(rows);
  revalidatePath("/hoy");
  return { ok: Date.now() };
}

/** Versión para botones de sugerencia (sin estado de formulario). */
export async function addSuggestion(formData: FormData) {
  await addMealItem({}, formData);
}

export async function deleteMealItem(formData: FormData) {
  const user = await requireUser();
  const id = z.coerce.number().int().positive().parse(formData.get("id"));
  // Filtra por usuario: nadie borra registros ajenos.
  await db.delete(mealLog).where(and(eq(mealLog.id, id), eq(mealLog.userId, user.id)));
  revalidatePath("/hoy");
}

const activitySchema = z
  .object({
    day: z.string().refine(isIsoDay),
    type: z.enum(ACTIVITY_TYPES, { message: "Elegí una actividad" }),
    intensity: z.enum(INTENSITIES).optional(),
    minutes: z.preprocess(normalizeDecimal, z.coerce.number().positive("Ingresá los minutos").max(600, "Revisá los minutos").optional()),
    distanceKm: z.preprocess(normalizeDecimal, z.coerce.number().positive().max(200, "Revisá la distancia").optional()),
    steps: z.preprocess(normalizeDecimal, z.coerce.number().int("Ingresá los pasos sin decimales").positive().max(100_000, "Revisá los pasos").optional()),
  })
  .refine((a) => (a.type === "steps" ? a.steps != null : a.minutes != null), {
    message: "Completá la cantidad",
  });

export type AddActivityState = { error?: string; ok?: number };

export async function addActivity(_prev: AddActivityState, formData: FormData): Promise<AddActivityState> {
  const user = await requireUser();
  const parsed = activitySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisá los datos" };
  const a = parsed.data;
  if (a.day > addDays(todayIn(APP_TIMEZONE), 1)) return { error: "No se puede registrar un día futuro" };

  const [profileRow, measurement] = await Promise.all([getProfile(user.id), getLatestMeasurement(user.id)]);
  if (!profileRow || !measurement) return { error: "Completá tus datos primero" };
  const r = computeActivity(a, measurement.weightKg, profileRow.heightCm);

  // Los pasos son el total del día: un nuevo registro reemplaza al anterior.
  if (a.type === "steps") {
    await db
      .delete(activityLog)
      .where(and(eq(activityLog.userId, user.id), eq(activityLog.day, a.day), eq(activityLog.type, "steps")));
  }
  await db.insert(activityLog).values({
    userId: user.id,
    day: a.day,
    type: a.type,
    intensity: a.type === "steps" || a.distanceKm ? null : (a.intensity ?? "moderate"),
    minutes: r.minutes,
    distanceKm: a.distanceKm ?? null,
    steps: a.type === "steps" ? (a.steps ?? null) : null,
    met: r.met,
    kcal: r.kcal,
  });
  revalidatePath("/hoy");
  return { ok: Date.now() };
}

export async function deleteActivity(formData: FormData) {
  const user = await requireUser();
  const id = z.coerce.number().int().positive().parse(formData.get("id"));
  await db.delete(activityLog).where(and(eq(activityLog.id, id), eq(activityLog.userId, user.id)));
  revalidatePath("/hoy");
}
