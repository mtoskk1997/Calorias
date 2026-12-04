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

/**
 * Calcula y guarda un plan nuevo con los datos más recientes y la configuración vigente.
 * El ajuste por progreso se conserva mientras no cambie el objetivo.
 */
export async function createPlan(userId: string, goal?: Goal, opts: { adjustKcal?: number } = {}) {
  const [p, m, active, prev] = await Promise.all([
    getProfile(userId),
    getLatestMeasurement(userId),
    getActiveConfig(),
    getLatestPlan(userId),
  ]);
  if (!p || !m) throw new Error("Falta completar el perfil");

  const age = ageFromBirthDate(p.birthDate);
  const input = {
    sex: p.sex,
    age,
    weightKg: m.weightKg,
    heightCm: p.heightCm,
    bodyFatPct: m.bodyFatPct ?? undefined,
    activity: p.activityLevel,
    goal,
  };
  const finalGoal = buildPlan(input, active.config).goal;
  const adjustKcal = opts.adjustKcal ?? (prev && prev.goal === finalGoal ? prev.adjustKcal : 0);
  const r = buildPlan({ ...input, adjustKcal }, active.config);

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
    adjustKcal,
  });
}

/** Fecha en que empezó el objetivo actual: el plan más viejo de la racha con el mismo objetivo. */
export async function getGoalSince(userId: string): Promise<Date | null> {
  const plans = await db
    .select({ goal: plan.goal, createdAt: plan.createdAt })
    .from(plan)
    .where(eq(plan.userId, userId))
    .orderBy(desc(plan.createdAt), desc(plan.id));
  if (plans.length === 0) return null;
  let since = plans[0].createdAt;
  for (const p of plans) {
    if (p.goal !== plans[0].goal) break;
    since = p.createdAt;
  }
  return since;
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
      adjustKcal: saved.adjustKcal,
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
