import { z } from "zod";
import { decimal, normalizeDecimal } from "../decimal";
import { FOOD_GROUPS } from "./exchanges";

const per100 = (label: string) =>
  decimal(`Ingresá ${label}`).pipe(z.number().min(0, `${label} no puede ser negativo`).max(100, `${label} no puede superar 100 g`));

const optionalNumber = z.preprocess(
  (v) => normalizeDecimal(v) ?? null,
  z.coerce.number({ message: "Ingresá un número" }).positive("Tiene que ser mayor a 0").max(1000).nullable(),
);

/** Validación del formulario de alimentos del admin. Valores cada 100 g. */
export const foodInputSchema = z
  .object({
    name: z.string().trim().min(2, "Poné un nombre").max(80),
    group: z.enum(FOOD_GROUPS, { message: "Elegí un grupo" }),
    kcal: decimal("Ingresá las calorías").pipe(z.number().min(0).max(900, "Más de 900 kcal cada 100 g no es posible")),
    proteinG: per100("la proteína"),
    carbsG: per100("los carbohidratos"),
    fatG: per100("las grasas"),
    unitName: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(30).nullable()),
    unitG: optionalNumber,
    maxPortionG: optionalNumber,
    forMain: z.boolean(),
    forSnack: z.boolean(),
    active: z.boolean(),
    sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
    source: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(80).nullable()),
  })
  .refine((f) => f.proteinG + f.carbsG + f.fatG <= 100.5, {
    message: "Proteína, carbohidratos y grasas no pueden sumar más de 100 g cada 100 g",
    path: ["fatG"],
  })
  .refine((f) => (f.unitName == null) === (f.unitG == null), {
    message: "Completá el nombre de la unidad y su peso, o dejá los dos vacíos",
    path: ["unitG"],
  })
  .refine((f) => f.forMain || f.forSnack, {
    message: "Marcá al menos un tipo de comida",
    path: ["forSnack"],
  });

export type FoodInput = z.infer<typeof foodInputSchema>;

/** Diferencia entre las kcal cargadas y las que salen de los macros. Alta = posible error de carga (la fibra explica hasta ~20 %). */
export function kcalMismatchPct(f: Pick<FoodInput, "kcal" | "proteinG" | "carbsG" | "fatG">): number {
  const calc = f.proteinG * 4 + f.carbsG * 4 + f.fatG * 9;
  if (f.kcal === 0) return calc === 0 ? 0 : 100;
  return Math.round((Math.abs(calc - f.kcal) / f.kcal) * 100);
}
