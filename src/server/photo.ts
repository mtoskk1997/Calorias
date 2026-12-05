import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import {
  type FoodRef,
  foodListText,
  PHOTO_SYSTEM_PROMPT,
  photoAnalysisSchema,
  type PhotoItem,
  type PhotoMediaType,
  reconcilePhotoItems,
} from "@/lib/nutrition/photo";

const MODEL = process.env.PHOTO_MODEL || "claude-opus-5-5";

/** La foto del plato solo se ofrece si hay clave de la API de Claude. */
export const photoEnabled = () => !!process.env.ANTHROPIC_API_KEY;

export type PhotoResult = { ok: true; items: PhotoItem[]; notes: string } | { ok: false; error: string };

let client: Anthropic | null = null;

/** Identifica los alimentos de la foto y estima sus gramos. No guarda nada: el usuario confirma después. */
export async function analyzePlatePhoto(base64: string, mediaType: PhotoMediaType, foods: FoodRef[], mealName: string): Promise<PhotoResult> {
  client ??= new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      // Si el modelo rechaza la imagen por un filtro de seguridad, la API reintenta con otro modelo.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(photoAnalysisSchema) },
      system: [
        { type: "text", text: PHOTO_SYSTEM_PROMPT },
        // La lista de alimentos cambia poco: se cachea junto con las instrucciones.
        { type: "text", text: `Alimentos disponibles (id: nombre):\n${foodListText(foods)}`, cache_control: { type: "ephemeral" } },
      ],
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
            { type: "text", text: `Foto de: ${mealName}. Identificá los alimentos y estimá los gramos.` },
          ],
        },
      ],
    });
    if (response.stop_reason === "refusal") return { ok: false, error: "No se pudo analizar esta foto. Cargá los alimentos a mano." };
    if (response.stop_reason === "max_tokens" || !response.parsed_output) {
      return { ok: false, error: "La respuesta llegó incompleta. Probá de nuevo." };
    }
    const out = response.parsed_output;
    return { ok: true, items: reconcilePhotoItems(out, foods), notes: out.notes.trim() };
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return { ok: false, error: "Hay muchos pedidos en este momento. Probá en un minuto." };
    if (e instanceof Anthropic.AuthenticationError) {
      console.error("Foto del plato: la clave de la API de Claude no es válida");
      return { ok: false, error: "El análisis de fotos no está disponible. Cargá los alimentos a mano." };
    }
    if (e instanceof Anthropic.BadRequestError) {
      console.error("Foto del plato:", e.message);
      return { ok: false, error: "No se pudo leer la imagen. Probá con otra foto." };
    }
    console.error("Foto del plato:", e);
    return { ok: false, error: "No se pudo analizar la foto. Probá de nuevo o cargá los alimentos a mano." };
  }
}
