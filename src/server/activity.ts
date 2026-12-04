import "server-only";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { activityLog } from "@/db/schema";

export type ActivityRow = typeof activityLog.$inferSelect;

/** Actividades del usuario entre dos días (inclusive). Siempre filtra por userId. */
export async function listActivities(userId: string, from: string, to: string): Promise<ActivityRow[]> {
  return db
    .select()
    .from(activityLog)
    .where(and(eq(activityLog.userId, userId), gte(activityLog.day, from), lte(activityLog.day, to)))
    .orderBy(asc(activityLog.day), asc(activityLog.createdAt), asc(activityLog.id));
}
