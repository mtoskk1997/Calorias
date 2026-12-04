import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { mealLog } from "@/db/schema";

export type MealLogRow = typeof mealLog.$inferSelect;

/** Registro de un día del usuario. Siempre filtra por userId. */
export async function listDay(userId: string, day: string): Promise<MealLogRow[]> {
  return db
    .select()
    .from(mealLog)
    .where(and(eq(mealLog.userId, userId), eq(mealLog.day, day)))
    .orderBy(asc(mealLog.createdAt), asc(mealLog.id));
}
