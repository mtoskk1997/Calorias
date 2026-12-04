"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { bodyMeasurement, profile } from "@/db/schema";
import { decimal, normalizeDecimal } from "@/lib/decimal";
import { ageFromBirthDate } from "@/lib/nutrition/plan";
import { createPlan, getLatestPlan } from "@/server/profile";
import { requireUser } from "@/server/session";

const num = (min: number, max: number, msg: string) => decimal(msg).pipe(z.number().min(min, msg).max(max, msg));

const profileSchema = z.object({
  sex: z.enum(["male", "female"], { message: "Elegí una opción" }),
  birthDate: z.coerce
    .date({ message: "Ingresá una fecha válida" })
    .refine((d) => {
      const age = ageFromBirthDate(d);
      return age >= 16 && age <= 100;
    }, "La app está pensada para personas de 16 a 100 años"),
  heightCm: num(120, 230, "Ingresá tu altura en cm, entre 120 y 230"),
  weightKg: num(30, 300, "Ingresá tu peso en kg, entre 30 y 300"),
  bodyFatPct: z.preprocess(
    normalizeDecimal,
    z.coerce.number().min(3, "Ingresá un % entre 3 y 60, o dejalo vacío").max(60, "Ingresá un % entre 3 y 60, o dejalo vacío").optional(),
  ),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"], {
    message: "Elegí tu nivel de actividad",
  }),
});

export type ProfileFormState = {
  errors?: Partial<Record<keyof z.infer<typeof profileSchema>, string>>;
  values?: Record<string, string>;
};

export async function saveProfile(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const user = await requireUser();
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: ProfileFormState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof NonNullable<ProfileFormState["errors"]>;
      errors[key] ??= issue.message;
    }
    return { errors, values: raw };
  }
  const d = parsed.data;

  await db
    .insert(profile)
    .values({
      userId: user.id,
      sex: d.sex,
      birthDate: d.birthDate,
      heightCm: d.heightCm,
      activityLevel: d.activityLevel,
    })
    .onConflictDoUpdate({
      target: profile.userId,
      set: {
        sex: d.sex,
        birthDate: d.birthDate,
        heightCm: d.heightCm,
        activityLevel: d.activityLevel,
        updatedAt: new Date(),
      },
    });
  await db
    .insert(bodyMeasurement)
    .values({ userId: user.id, weightKg: d.weightKg, bodyFatPct: d.bodyFatPct ?? null });

  // Si el usuario había elegido un objetivo distinto del recomendado, se respeta.
  const prev = await getLatestPlan(user.id);
  await createPlan(user.id, prev && prev.goal !== prev.recommendedGoal ? prev.goal : undefined);

  redirect("/plan");
}
