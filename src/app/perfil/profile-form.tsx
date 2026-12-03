"use client";

import { useActionState } from "react";
import { ACTIVITY_LABELS } from "@/lib/nutrition/labels";
import { type ProfileFormState, saveProfile } from "./actions";

export function ProfileForm({ initial, isNew }: { initial: Record<string, string>; isNew: boolean }) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(saveProfile, {});
  const v = state.values ?? initial;
  const e = state.errors ?? {};

  return (
    <form action={action} className="card space-y-5" noValidate>
      <fieldset>
        <legend className="label">Sexo</legend>
        <div className="flex gap-4">
          {[
            ["male", "Hombre"],
            ["female", "Mujer"],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2">
              <input type="radio" name="sex" value={value} defaultChecked={v.sex === value} required />
              {label}
            </label>
          ))}
        </div>
        {e.sex && <p className="error">{e.sex}</p>}
      </fieldset>

      <Field id="birthDate" label="Fecha de nacimiento" type="date" value={v.birthDate} error={e.birthDate} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="heightCm" label="Altura (cm)" type="number" inputMode="decimal" value={v.heightCm} error={e.heightCm} />
        <Field id="weightKg" label="Peso (kg)" type="number" inputMode="decimal" step="0.1" value={v.weightKg} error={e.weightKg} />
      </div>

      <Field
        id="bodyFatPct"
        label="Porcentaje de grasa (opcional)"
        type="number"
        inputMode="decimal"
        step="0.1"
        value={v.bodyFatPct}
        error={e.bodyFatPct}
        hint="Si no lo sabés, dejalo vacío y lo estimamos (con menos precisión). Lo ideal es medirlo con bioimpedancia o pliegues."
      />

      <div>
        <label htmlFor="activityLevel" className="label">Nivel de actividad</label>
        <select id="activityLevel" name="activityLevel" defaultValue={v.activityLevel} className="input">
          {Object.entries(ACTIVITY_LABELS).map(([value, { label, hint }]) => (
            <option key={value} value={value}>
              {label} — {hint}
            </option>
          ))}
        </select>
        {e.activityLevel && <p className="error">{e.activityLevel}</p>}
      </div>

      <button type="submit" disabled={pending} className="btn w-full">
        {isNew ? "Calcular mi plan" : "Guardar y recalcular"}
      </button>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  error,
  hint,
  ...rest
}: {
  id: string;
  label: string;
  value?: string;
  error?: string;
  hint?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input
        id={id}
        name={id}
        defaultValue={value}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className="input"
        {...rest}
      />
      {error ? (
        <p id={`${id}-error`} className="error">{error}</p>
      ) : (
        hint && <p id={`${id}-hint`} className="hint">{hint}</p>
      )}
    </div>
  );
}
