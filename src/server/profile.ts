import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bodyMeasurement, plan, profile } from "@/db/schema";
import type { Goal } from "@/lib/nutrition/config";
import { ageFromBirthDate, buildPlan } from "@/lib/nutrition/plan";
import { getActiveConfig, getConfigById } from "./config";

// Todas las funciones reciben el userId de la sesión y filtran por él.

export async function getProfile(userId: string) {
  const [p] = await db.select().from(profile).where(eq(profile.userId, userId));
  return p ?? null;
}

export async function getLatestMeasurement(userId: string) {
  const [m] = await db
    .select()
    .from(bodyMeasurement)
    .where(eq(bodyMeasurement.userId, userId))
    .orderBy(desc(bodyMeasurement.measuredAt), desc(bodyMeasurement.id))
    .limit(1);
  return m ?? null;
}

export async function getLatestPlan(userId: string) {
  const [p] = await db
    .select()
    .from(plan)
    .where(eq(plan.userId, userId))
    .orderBy(desc(plan.createdAt), desc(plan.id))
    .limit(1);
  return p ?? null;
}

/** Calcula y guarda un plan nuevo con los datos más recientes y la configuración vigente. */
export async function createPlan(userId: string, goal?: Goal) {
  const [p, m, active] = await Promise.all([
    getProfile(userId),
    getLatestMeasurement(userId),
    getActiveConfig(),
  ]);
  if (!p || !m) throw new Error("Falta completar el perfil");

  const age = ageFromBirthDate(p.birthDate);
  const r = buildPlan(
    {
      sex: p.sex,
      age,
      weightKg: m.weightKg,
      heightCm: p.heightCm,
      bodyFatPct: m.bodyFatPct ?? undefined,
      activity: p.activityLevel,
      goal,
    },
    active.config,
  );

  await db.insert(plan).values({
    userId,
    configId: active.id,
    measurementId: m.id,
    age,
    activityLevel: p.activityLevel,
    goal: r.goal,
    recommendedGoal: r.recommendedGoal,
    bodyFatPct: r.bodyFatPct,
    bodyFatEstimated: r.bodyFatEstimated,
    bmr: r.bmr,
    maintenanceKcal: r.maintenanceKcal,
    targetKcal: r.targetKcal,
    proteinG: r.proteinG,
    fatG: r.fatG,
    carbsG: r.carbsG,
  });
}

/** Plan guardado + detalle recalculado con la misma configuración y los mismos datos. */
export async function getPlanDetail(userId: string) {
  const saved = await getLatestPlan(userId);
  if (!saved) return null;
  const [p, [m], config, active] = await Promise.all([
    getProfile(userId),
    db.select().from(bodyMeasurement).where(eq(bodyMeasurement.id, saved.measurementId)),
    getConfigById(saved.configId),
    getActiveConfig(),
  ]);
  if (!p || !m) return null;
  const detail = buildPlan(
    {
      sex: p.sex,
      age: saved.age,
      weightKg: m.weightKg,
      heightCm: p.heightCm,
      bodyFatPct: saved.bodyFatEstimated ? undefined : saved.bodyFatPct,
      activity: saved.activityLevel,
      goal: saved.goal,
    },
    config,
  );
  return {
    saved,
    detail,
    weightKg: m.weightKg,
    config,
    configOutdated: saved.configId !== active.id,
  };
}
