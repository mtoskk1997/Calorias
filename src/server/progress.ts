import "server-only";
import { and, asc, eq, gte, lt, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLog, bodyMeasurement, mealLog } from "@/db/schema";
import { addDays, APP_TIMEZONE, todayIn } from "@/lib/date";
import { computeBalance } from "@/lib/balance";
import { dailyWeights, evaluateProgress, type WeighIn } from "@/lib/progress";
import { type ActivityType, isGymSession } from "@/lib/training/activities";
import { getGoalSince, getPlanDetail } from "./profile";

/** Pesajes del usuario, uno por día. */
export async function getWeighIns(userId: string): Promise<WeighIn[]> {
  const rows = await db
    .select({ measuredAt: bodyMeasurement.measuredAt, weightKg: bodyMeasurement.weightKg })
    .from(bodyMeasurement)
    .where(eq(bodyMeasurement.userId, userId))
    .orderBy(asc(bodyMeasurement.measuredAt), asc(bodyMeasurement.id));
  return dailyWeights(rows.map((r) => ({ day: todayIn(APP_TIMEZONE, r.measuredAt), weightKg: r.weightKg })));
}

/** Días con comidas registradas y su promedio de kcal, en [from, to). */
export async function getIntakeSummary(userId: string, from: string, to: string) {
  const rows = await db
    .select({ day: mealLog.day, kcal: sql<number>`sum(${mealLog.kcal})`.mapWith(Number) })
    .from(mealLog)
    .where(and(eq(mealLog.userId, userId), gte(mealLog.day, from), lt(mealLog.day, to)))
    .groupBy(mealLog.day);
  const loggedDays = rows.length;
  const avgKcal = loggedDays ? rows.reduce((a, r) => a + r.kcal, 0) / loggedDays : 0;
  return { loggedDays, avgKcal: Math.round(avgKcal) };
}

/** Mediodía del día indicado en Argentina (≈ UTC-3), para que el día no cambie al convertir zonas. */
export function dayToTimestamp(day: string): Date {
  return new Date(`${day}T15:00:00Z`);
}

/** Evaluación completa del progreso del usuario con su plan actual. */
export async function getProgress(userId: string) {
  const [planData, goalSinceDate, weighIns] = await Promise.all([
    getPlanDetail(userId),
    getGoalSince(userId),
    getWeighIns(userId),
  ]);
  if (!planData || !goalSinceDate) return null;

  const today = todayIn(APP_TIMEZONE);
  const goalSince = todayIn(APP_TIMEZONE, goalSinceDate);
  const s = planData.config.progress;
  const windowStart = [addDays(today, -s.windowDays), goalSince].sort().at(-1)!;
  // Hoy no cuenta: el día todavía no terminó.
  const intake = await getIntakeSummary(userId, windowStart, today);

  const evaluation = evaluateProgress({
    weighIns,
    today,
    goalSince,
    goal: planData.saved.goal,
    expected: planData.detail.expectedWeeklyChangeKg,
    currentAdjustKcal: planData.saved.adjustKcal,
    settings: s,
    intake: { ...intake, targetKcal: planData.detail.targetKcal },
  });
  return { plan: planData, weighIns, today, goalSince, intake, evaluation };
}

/** Totales diarios de comidas y actividad en [from, to] (inclusive). */
export async function getDailyTotals(userId: string, from: string, to: string) {
  const [intake, activity] = await Promise.all([
    db
      .select({ day: mealLog.day, kcal: sql<number>`sum(${mealLog.kcal})`.mapWith(Number) })
      .from(mealLog)
      .where(and(eq(mealLog.userId, userId), gte(mealLog.day, from), lte(mealLog.day, to)))
      .groupBy(mealLog.day),
    db
      .select({ day: activityLog.day, type: activityLog.type, kcal: activityLog.kcal })
      .from(activityLog)
      .where(and(eq(activityLog.userId, userId), gte(activityLog.day, from), lte(activityLog.day, to))),
  ]);
  return {
    intake,
    activity: activity.map((a) => ({ day: a.day, kcal: a.kcal, gym: isGymSession(a.type as ActivityType) })),
  };
}

/** Balance de los últimos `days` días (hasta hoy) contra la meta y el mantenimiento del plan actual. */
export async function getBalance(userId: string, plan: { targetKcal: number; maintenanceKcal: number }, days = 7) {
  const today = todayIn(APP_TIMEZONE);
  const totals = await getDailyTotals(userId, addDays(today, -(days - 1)), today);
  return computeBalance({ to: today, days, today, ...plan, ...totals });
}
