"use client";

import { useActionState } from "react";
import { GOAL_LABELS, GOALS } from "@/lib/nutrition/config";
import { type ConfigFormState, saveNutritionConfig } from "./actions";

const SEXES = [
  ["male", "Hombres"],
  ["female", "Mujeres"],
] as const;

export function ConfigForm({ initial }: { initial: Record<string, string> }) {
  const [state, action, pending] = useActionState<ConfigFormState, FormData>(saveNutritionConfig, {});
  const v = state.values ?? initial;
  const errors = state.errors ?? {};
  /** Errores de un grupo (el propio y los de sus campos). */
  const groupErrors = (prefix: string) =>
    [...new Set(Object.entries(errors).filter(([k]) => k === prefix || k.startsWith(`${prefix}.`)).map(([, m]) => m))];

  const num = (name: string, label: string, opts: { step?: string; suffix?: string } = {}) => (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      <span className="flex items-center gap-2">
        <input
          name={name}
          defaultValue={v[name]}
          inputMode="decimal"
          aria-invalid={Object.keys(errors).some((k) => name.startsWith(k))}
          className="input tabular-nums aria-invalid:border-danger"
        />
        {opts.suffix && <span className="shrink-0 text-muted">{opts.suffix}</span>}
      </span>
    </label>
  );

  const errorsFor = (prefix: string) => {
    const list = groupErrors(prefix);
    return list.length ? (
      <ul className="error" role="alert">
        {list.map((m) => <li key={m}>{m}</li>)}
      </ul>
    ) : null;
  };

  return (
    <form action={action} className="space-y-6" noValidate>
      {state.saved && (
        <p className="rounded-lg bg-accent/15 p-3 text-accent" role="status">
          Guardado. Es la nueva versión vigente.
        </p>
      )}
      {Object.keys(errors).length > 0 && (
        <p className="rounded-lg bg-warning-bg p-3 text-warning-fg" role="alert">
          No se guardó: revisá los valores marcados.
        </p>
      )}

      <section className="card space-y-4">
        <div>
          <h2 className="font-semibold">1. Objetivo según el % de grasa</h2>
          <p className="hint">Por debajo del primer corte → volumen; por encima del último → déficit agresivo.</p>
        </div>
        {SEXES.map(([sex, label]) => (
          <div key={sex}>
            <h3 className="mb-2 text-sm font-medium">{label}</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              {num(`goalThresholds.${sex}.bulkBelow`, "Volumen por debajo de", { suffix: "%" })}
              {num(`goalThresholds.${sex}.recompBelow`, "Recomposición por debajo de", { suffix: "%" })}
              {num(`goalThresholds.${sex}.cutBelow`, "Déficit moderado por debajo de", { suffix: "%" })}
            </div>
            {errorsFor(`goalThresholds.${sex}`)}
          </div>
        ))}
      </section>

      <section className="card space-y-4">
        <div>
          <h2 className="font-semibold">2. Calorías y ritmo esperado</h2>
          <p className="hint">Ajuste sobre las calorías de mantenimiento (negativo = déficit) y cambio de peso semanal en % del peso.</p>
        </div>
        {GOALS.map((g) => (
          <div key={g}>
            <h3 className="mb-2 text-sm font-medium">{GOAL_LABELS[g]}</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              {num(`calorieAdjustmentPct.${g}`, "Ajuste de calorías", { suffix: "%" })}
              {num(`expectedWeeklyChangePct.${g}.0`, "Ritmo semanal desde", { suffix: "%" })}
              {num(`expectedWeeklyChangePct.${g}.1`, "hasta", { suffix: "%" })}
            </div>
            {errorsFor(`calorieAdjustmentPct.${g}`)}
            {errorsFor(`expectedWeeklyChangePct.${g}`)}
          </div>
        ))}
        <div>
          <h3 className="mb-2 text-sm font-medium">Mínimo de calorías (además, nunca por debajo del metabolismo basal)</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {num("minCalories.male", "Hombres", { suffix: "kcal" })}
            {num("minCalories.female", "Mujeres", { suffix: "kcal" })}
          </div>
          {errorsFor("minCalories")}
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">3. Macros</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {num("protein.gPerKgLeanDeficit", "Proteína en déficit y recomposición", { suffix: "g/kg magro" })}
          {num("protein.gPerKgLeanSurplus", "Proteína en volumen", { suffix: "g/kg magro" })}
          {num("fat.gPerKgBody", "Grasas", { suffix: "g/kg de peso" })}
          {num("fat.minPctCalories", "Grasas, mínimo", { suffix: "% de las kcal" })}
        </div>
        {errorsFor("protein")}
        {errorsFor("fat")}
        <p className="hint">Los carbohidratos son el resto de las calorías.</p>
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">4. Actividad</h2>
        {GOALS.map((g) => (
          <fieldset key={g}>
            <legend className="mb-2 text-sm font-medium">{GOAL_LABELS[g]}</legend>
            <label className="mb-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name={`activity.${g}.stepsEnabled`} defaultChecked={v[`activity.${g}.stepsEnabled`] === "on"} />
              Meta de pasos diarios
            </label>
            <div className="grid gap-3 sm:grid-cols-4">
              {num(`activity.${g}.steps.0`, "Pasos desde")}
              {num(`activity.${g}.steps.1`, "hasta")}
              {num(`activity.${g}.gymDays.0`, "Gimnasio, días desde")}
              {num(`activity.${g}.gymDays.1`, "hasta")}
            </div>
            {errorsFor(`activity.${g}`)}
          </fieldset>
        ))}
      </section>

      <button type="submit" disabled={pending} className="btn">Guardar nueva versión</button>
    </form>
  );
}
