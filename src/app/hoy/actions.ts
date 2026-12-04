"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { mealLog } from "@/db/schema";
import { addDays, APP_TIMEZONE, isIsoDay, todayIn } from "@/lib/date";
import { decimal } from "@/lib/decimal";
import { macrosFor } from "@/lib/nutrition/exchanges";
import { getFood } from "@/server/foods";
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

  const m = macrosFor(f, grams);
  await db.insert(mealLog).values({
    userId: user.id,
    day,
    meal,
    foodId: f.id,
    foodName: f.name,
    grams,
    kcal: m.kcal,
    proteinG: m.proteinG,
    carbsG: m.carbsG,
    fatG: m.fatG,
  });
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
