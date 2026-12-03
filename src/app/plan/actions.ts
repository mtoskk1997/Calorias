"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { GOALS } from "@/lib/nutrition/config";
import { createPlan, getLatestPlan } from "@/server/profile";
import { requireUser } from "@/server/session";

export async function changeGoal(formData: FormData) {
  const user = await requireUser();
  const goal = z.enum(GOALS).parse(formData.get("goal"));
  await createPlan(user.id, goal);
  revalidatePath("/plan");
}

/** Recalcula con la configuración vigente, manteniendo el objetivo si había sido elegido a mano. */
export async function recalculate() {
  const user = await requireUser();
  const prev = await getLatestPlan(user.id);
  await createPlan(user.id, prev && prev.goal !== prev.recommendedGoal ? prev.goal : undefined);
  revalidatePath("/plan");
}
