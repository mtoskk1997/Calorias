import { z } from "zod";

/**
 * Análisis de la foto del plato (etapa 2). La IA solo propone: el usuario confirma o corrige
 * cada alimento y cantidad antes de registrarlo.
 */

export const CONFIDENCE = ["alta", "media", "baja"] as const;
export type Confidence = (typeof CONFIDENCE)[number];

/** Lo que tiene que devolver el modelo (salida estructurada). */
export const photoAnalysisSchema = z.object({
  items: z.array(
    z.object({
      /** id de la tabla de alimentos; 0 si nada se parece. */
      foodId: z.number().int(),
      /** Qué se ve en la foto, en pocas palabras. */
      seen: z.string(),
      grams: z.number(),
      confidence: z.enum(CONFIDENCE),
    }),
  ),
  /** Aclaraciones para el usuario (p. ej. "no se ve si tiene aceite"). Vacío si no hay. */
  notes: z.string(),
});
export type PhotoAnalysis = z.infer<typeof photoAnalysisSchema>;

export interface FoodRef {
  id: number;
  name: string;
  group: string;
  unitName: string | null;
  unitG: number | null;
}

export const PHOTO_SYSTEM_PROMPT = `Sos un asistente de nutrición. Recibís la foto de un plato de comida y una lista de alimentos con su id.
Tu tarea: identificar cada alimento visible y estimar su peso en gramos tal como se ve (cocido si está cocido).

Reglas:
- Usá solo ids de la lista. Elegí el alimento más parecido (p. ej. "bife de cuadril" → la carne vacuna magra que esté en la lista).
- Si algo no tiene un equivalente razonable en la lista, usá foodId 0 y describilo en "seen".
- Estimá los gramos con referencias de tamaño (plato de ~26 cm, cubiertos, mano). Redondeá a 5 g.
- No inventes alimentos que no se ven. El aceite o la manteca solo si se notan (brillo, fritura); si no se puede saber, aclaralo en "notes".
- confidence: "alta" si el alimento y la porción son claros, "media" si dudás de uno de los dos, "baja" si dudás de ambos.
- Si la imagen no es comida, devolvé items vacío y explicalo en "notes".
- Escribí "seen" y "notes" en español rioplatense, breves.`;

/** Lista de alimentos para el prompt: una línea por alimento. */
export function foodListText(foods: FoodRef[]): string {
  return foods
    .map((f) => `${f.id}: ${f.name}${f.unitName && f.unitG ? ` (1 ${f.unitName} ≈ ${Math.round(f.unitG)} g)` : ""}`)
    .join("\n");
}

export interface PhotoItem {
  /** null = no está en la tabla; el usuario tiene que elegir uno o descartarlo. */
  foodId: number | null;
  foodName: string | null;
  seen: string;
  grams: number;
  confidence: Confidence;
}

export const MAX_PHOTO_ITEM_G = 1500;

/**
 * Valida la respuesta contra la tabla: descarta ids inexistentes (quedan como "sin equivalente"),
 * acota los gramos a un rango razonable, redondea a 5 g y une alimentos repetidos.
 */
export function reconcilePhotoItems(analysis: PhotoAnalysis, foods: FoodRef[]): PhotoItem[] {
  const byId = new Map(foods.map((f) => [f.id, f]));
  const out: PhotoItem[] = [];
  for (const it of analysis.items) {
    if (!Number.isFinite(it.grams) || it.grams <= 0) continue;
    const grams = Math.min(MAX_PHOTO_ITEM_G, Math.max(5, Math.round(it.grams / 5) * 5));
    const f = byId.get(it.foodId);
    const existing = f ? out.find((o) => o.foodId === f.id) : undefined;
    if (existing) {
      existing.grams = Math.min(MAX_PHOTO_ITEM_G, existing.grams + grams);
      existing.seen = `${existing.seen}; ${it.seen}`;
      if (CONFIDENCE.indexOf(it.confidence) > CONFIDENCE.indexOf(existing.confidence)) existing.confidence = it.confidence;
      continue;
    }
    out.push({ foodId: f?.id ?? null, foodName: f?.name ?? null, seen: it.seen.trim(), grams, confidence: it.confidence });
  }
  return out;
}

export const PHOTO_MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type PhotoMediaType = (typeof PHOTO_MEDIA_TYPES)[number];
export const isPhotoMediaType = (t: string): t is PhotoMediaType => (PHOTO_MEDIA_TYPES as readonly string[]).includes(t);
/** El navegador achica la foto antes de enviarla; esto es un tope de seguridad. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
