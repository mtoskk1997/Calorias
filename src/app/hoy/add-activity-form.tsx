"use client";

import { useActionState, useState } from "react";
import { ACTIVITIES, ACTIVITY_LABELS, ACTIVITY_TYPES, type ActivityType, INTENSITIES } from "@/lib/training/activities";
import { type AddActivityState, addActivity } from "./actions";

export function AddActivityForm({ day }: { day: string }) {
  const [state, action, pending] = useActionState<AddActivityState, FormData>(addActivity, {});
  // Al agregar con éxito cambia `ok` y se vuelve a montar el formulario vacío.
  return <Fields key={state.ok ?? 0} day={day} state={state} action={action} pending={pending} />;
}

function Fields({
  day,
  state,
  action,
  pending,
}: { day: string; state: AddActivityState; action: (f: FormData) => void; pending: boolean }) {
  const [type, setType] = useState<ActivityType | "">("");
  const def = type && type !== "steps" ? ACTIVITIES[type] : null;

  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="day" value={day} />
      <div>
        <label htmlFor="act-type" className="sr-only">Actividad</label>
        <select
          id="act-type"
          name="type"
          value={type}
          onChange={(e) => setType(e.target.value as ActivityType | "")}
          className="input"
          required
        >
          <option value="">Agregar actividad…</option>
          {ACTIVITY_TYPES.map((t) => (
            <option key={t} value={t}>{ACTIVITY_LABELS[t]}</option>
          ))}
        </select>
      </div>

      {type === "steps" && (
        <div>
          <label htmlFor="act-steps" className="label">Cantidad de pasos</label>
          <input id="act-steps" name="steps" inputMode="numeric" className="input" placeholder="Ej.: 8500" required />
          <p className="hint">El total que marca el celular o el reloj. Si ya cargaste pasos hoy, se reemplazan.</p>
        </div>
      )}

      {def && (
        <div className={`grid gap-2 ${def.distance ? "grid-cols-2" : "grid-cols-1"}`}>
          <div>
            <label htmlFor="act-min" className="label">Minutos</label>
            <input id="act-min" name="minutes" inputMode="decimal" className="input" required />
          </div>
          {def.distance && (
            <div>
              <label htmlFor="act-km" className="label">Distancia en km (opcional)</label>
              <input id="act-km" name="distanceKm" inputMode="decimal" className="input" placeholder="Ej.: 3,5" />
            </div>
          )}
        </div>
      )}

      {def && (
        <fieldset>
          <legend className="label">Intensidad{def.distance ? " (si no cargás la distancia)" : ""}</legend>
          <div className="flex flex-wrap gap-2">
            {INTENSITIES.map((i) => (
              <label key={i} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
                <input type="radio" name="intensity" value={i} defaultChecked={i === "moderate"} />
                {def.intensityLabels[i]}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {type && (
        <button type="submit" className="btn w-full sm:w-auto" disabled={pending}>
          {pending ? "Guardando…" : "Registrar actividad"}
        </button>
      )}
      {state.error && <p className="error" role="alert">{state.error}</p>}
    </form>
  );
}
