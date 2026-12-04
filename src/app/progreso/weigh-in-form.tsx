"use client";

import { useActionState } from "react";
import { addWeighIn, type WeighInState } from "./actions";

export function WeighInForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<WeighInState, FormData>(addWeighIn, {});
  return (
    <form action={action} key={state.ok ?? 0} className="space-y-3" noValidate>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="weightKg" className="label">Peso (kg)</label>
          <input id="weightKg" name="weightKg" inputMode="decimal" className="input tabular-nums" required />
        </div>
        <div>
          <label htmlFor="bodyFatPct" className="label">% de grasa (opcional)</label>
          <input id="bodyFatPct" name="bodyFatPct" inputMode="decimal" className="input tabular-nums" />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="day" className="label">Fecha</label>
          <input id="day" name="day" type="date" defaultValue={today} max={today} className="input" required />
        </div>
      </div>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.ok && <p className="text-sm text-accent" role="status">Peso guardado.</p>}
      <button type="submit" disabled={pending} className="btn">Guardar peso</button>
    </form>
  );
}
