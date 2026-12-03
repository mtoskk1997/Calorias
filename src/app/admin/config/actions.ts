"use server";

import { revalidatePath } from "next/cache";
import { DEFAULT_NUTRITION_CONFIG, nutritionConfigSchema } from "@/lib/nutrition/config";
import { formToConfig } from "@/lib/nutrition/config-form";
import { saveConfig } from "@/server/config";
import { requireAdmin } from "@/server/session";

export type ConfigFormState = {
  /** Clave: ruta del campo o grupo (p. ej. "goalThresholds.male"). */
  errors?: Record<string, string>;
  values?: Record<string, string>;
  saved?: boolean;
};

export async function saveNutritionConfig(_prev: ConfigFormState, formData: FormData): Promise<ConfigFormState> {
  const admin = await requireAdmin();
  const values = Object.fromEntries(
    [...formData.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]),
  );
  const parsed = nutritionConfigSchema.safeParse(formToConfig((k) => values[k]));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      errors[key] ??=
        issue.code === "invalid_type" ? "Completá este valor con un número" : issue.message;
    }
    return { errors, values };
  }
  await saveConfig(parsed.data, admin.id);
  revalidatePath("/", "layout");
  return { saved: true };
}

export async function restoreDefaults() {
  const admin = await requireAdmin();
  await saveConfig(DEFAULT_NUTRITION_CONFIG, admin.id);
  revalidatePath("/", "layout");
}
