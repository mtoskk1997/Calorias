"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { food } from "@/db/schema";
import { type FoodInput, foodInputSchema } from "@/lib/nutrition/food-schema";
import { requireAdmin } from "@/server/session";

export type FoodFormState = {
  errors?: Partial<Record<keyof FoodInput | "form", string>>;
  values?: Record<string, string>;
};

export async function saveFood(_prev: FoodFormState, formData: FormData): Promise<FoodFormState> {
  await requireAdmin();
  const raw = Object.fromEntries(
    [...formData.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]),
  );
  const id = raw.id ? Number(raw.id) : null;
  const parsed = foodInputSchema.safeParse({
    ...raw,
    forMain: raw.forMain === "on",
    forSnack: raw.forSnack === "on",
    active: raw.active === "on",
  });
  if (!parsed.success) {
    const errors: FoodFormState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof FoodInput;
      errors[key] ??= issue.message;
    }
    return { errors, values: raw };
  }

  try {
    if (id) {
      await db.update(food).set({ ...parsed.data, updatedAt: new Date() }).where(eq(food.id, id));
    } else {
      await db.insert(food).values(parsed.data);
    }
  } catch (e) {
    // Violación de unicidad del nombre (código 23505 de Postgres).
    const code = (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") return { errors: { name: "Ya existe un alimento con ese nombre" }, values: raw };
    throw e;
  }
  revalidatePath("/admin/alimentos");
  revalidatePath("/plan");
  redirect("/admin/alimentos");
}

export async function toggleFoodActive(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const active = formData.get("active") === "true";
  await db.update(food).set({ active: !active, updatedAt: new Date() }).where(eq(food.id, id));
  revalidatePath("/admin/alimentos");
  revalidatePath("/plan");
}
