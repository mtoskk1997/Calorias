import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { food } from "@/db/schema";
import type { Food } from "@/lib/nutrition/exchanges";

export type FoodRow = typeof food.$inferSelect;

const toFood = (r: FoodRow): Food => ({
  id: r.id,
  name: r.name,
  group: r.group,
  kcal: r.kcal,
  proteinG: r.proteinG,
  carbsG: r.carbsG,
  fatG: r.fatG,
  unitName: r.unitName,
  unitG: r.unitG,
  maxPortionG: r.maxPortionG,
  forMain: r.forMain,
  forSnack: r.forSnack,
});

export async function listActiveFoods(): Promise<Food[]> {
  const rows = await db
    .select()
    .from(food)
    .where(eq(food.active, true))
    .orderBy(asc(food.group), asc(food.sortOrder), asc(food.name));
  return rows.map(toFood);
}

export async function listAllFoods(): Promise<FoodRow[]> {
  return db.select().from(food).orderBy(asc(food.group), asc(food.sortOrder), asc(food.name));
}

export async function getFood(id: number): Promise<FoodRow | null> {
  const [r] = await db.select().from(food).where(eq(food.id, id));
  return r ?? null;
}
