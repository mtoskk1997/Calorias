import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { nutritionConfig } from "@/db/schema";
import {
  DEFAULT_NUTRITION_CONFIG,
  type NutritionConfig,
  normalizeConfig,
  nutritionConfigSchema,
} from "@/lib/nutrition/config";

export interface ActiveConfig {
  /** null = valores por defecto del código (nunca se guardó una configuración). */
  id: number | null;
  config: NutritionConfig;
}

export async function getActiveConfig(): Promise<ActiveConfig> {
  const [row] = await db.select().from(nutritionConfig).orderBy(desc(nutritionConfig.id)).limit(1);
  return row ? { id: row.id, config: normalizeConfig(row.config) } : { id: null, config: DEFAULT_NUTRITION_CONFIG };
}

export async function getConfigById(id: number | null): Promise<NutritionConfig> {
  if (id == null) return DEFAULT_NUTRITION_CONFIG;
  const [row] = await db.select().from(nutritionConfig).where(eq(nutritionConfig.id, id));
  return row ? normalizeConfig(row.config) : DEFAULT_NUTRITION_CONFIG;
}

export async function saveConfig(config: NutritionConfig, userId: string) {
  const parsed = nutritionConfigSchema.parse(config);
  const [row] = await db
    .insert(nutritionConfig)
    .values({ config: parsed, createdBy: userId })
    .returning({ id: nutritionConfig.id });
  return row.id;
}
