"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import type { PhotoItem } from "@/lib/nutrition/photo";
import { type AddPhotoItemsState, addPhotoItems, analyzePhoto, type AnalyzePhotoState } from "./actions";

const MAX_SIDE = 1280;
const CONFIDENCE_TEXT = { alta: "", media: "Revisá la cantidad", baja: "Dudoso: revisá alimento y cantidad" } as const;

/** Achica la foto en el navegador (lado mayor 1280 px, JPEG): sube rápido y alcanza para identificar. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo procesar la foto"))), "image/jpeg", 0.85),
  );
}

export function PhotoMeal({
  day,
  meal,
  foods,
}: {
  day: string;
  meal: string;
  foods: { id: number; name: string }[];
}) {
  const [analysis, setAnalysis] = useState<AnalyzePhotoState>({});
  const [analyzing, startAnalyzing] = useTransition();
  const [saved, saveAction, saving] = useActionState<AddPhotoItemsState, FormData>(addPhotoItems, {});
  const inputRef = useRef<HTMLInputElement>(null);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    startAnalyzing(async () => {
      try {
        const fd = new FormData();
        fd.set("day", day);
        fd.set("meal", meal);
        fd.set("photo", new File([await shrink(file)], "plato.jpg", { type: "image/jpeg" }));
        setAnalysis(await analyzePhoto(fd));
      } catch {
        setAnalysis({ error: "No se pudo leer la foto. Probá con otra." });
      }
    });
  }

  // Una vez registrados los alimentos de esta foto, se cierra la revisión.
  const done = saved.ok != null && analysis.at != null && saved.ok > analysis.at;
  const items = done ? undefined : analysis.items;
  return (
    <div className="mt-3">
      <input ref={inputRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={onFile} />
      {!items && (
        <button type="button" className="btn-secondary w-full text-sm sm:w-auto" disabled={analyzing} onClick={() => inputRef.current?.click()}>
          {analyzing ? "Analizando la foto…" : "Cargar con foto"}
        </button>
      )}
      {!done && analysis.error && <p className="error" role="alert">{analysis.error}</p>}

      {items && (
        <form key={analysis.at} action={saveAction} className="mt-2 space-y-2 rounded-md bg-background p-3">
          <p className="text-sm font-medium">Esto es lo que vemos en la foto. Revisá y corregí antes de agregar:</p>
          <input type="hidden" name="day" value={day} />
          <input type="hidden" name="meal" value={meal} />
          <input type="hidden" name="count" value={items.length} />
          {items.length === 0 && <p className="text-sm text-muted">No encontramos alimentos en la foto.</p>}
          {items.map((it, i) => (
            <PhotoRow key={i} index={i} item={it} foods={foods} />
          ))}
          {analysis.notes && <p className="hint">{analysis.notes}</p>}
          <div className="flex flex-wrap gap-2">
            {items.length > 0 && (
              <button type="submit" className="btn text-sm" disabled={saving}>
                {saving ? "Agregando…" : "Agregar marcados"}
              </button>
            )}
            <button type="button" className="btn-secondary text-sm" onClick={() => setAnalysis({})}>
              Descartar
            </button>
          </div>
          {saved.error && <p className="error" role="alert">{saved.error}</p>}
          <p className="hint">Los gramos son estimados a ojo por la IA: si pesaste la comida, poné el valor real.</p>
        </form>
      )}
    </div>
  );
}

function PhotoRow({ index: i, item, foods }: { index: number; item: PhotoItem; foods: { id: number; name: string }[] }) {
  const [use, setUse] = useState(item.foodId != null);
  const warn = item.foodId == null ? "No está en la tabla: elegí uno parecido o desmarcalo" : CONFIDENCE_TEXT[item.confidence];
  return (
    <fieldset className="grid grid-cols-[auto_1fr_6rem] items-center gap-2 border-b border-border pb-2 last:border-0">
      <legend className="sr-only">Alimento {i + 1}: {item.seen}</legend>
      <input
        type="checkbox"
        name={`use-${i}`}
        checked={use}
        onChange={(e) => setUse(e.target.checked)}
        className="h-5 w-5"
        aria-label={`Agregar ${item.seen}`}
      />
      <div className="min-w-0">
        <label htmlFor={`pf-${i}`} className="block truncate text-sm text-muted">{item.seen}</label>
        <select id={`pf-${i}`} name={`food-${i}`} defaultValue={item.foodId ?? ""} className="input py-1 text-sm">
          <option value="">Elegí un alimento…</option>
          {foods.map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`pg-${i}`} className="block text-sm text-muted">Gramos</label>
        <input id={`pg-${i}`} name={`grams-${i}`} inputMode="decimal" defaultValue={item.grams} className="input py-1 text-sm" />
      </div>
      {warn && <p className="col-span-3 text-xs text-warning-fg">{warn}</p>}
    </fieldset>
  );
}
