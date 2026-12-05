"use client";

import { useActionState } from "react";
import { GOAL_LABELS, GOALS, MEAL_KIND_LABELS, MEAL_KINDS } from "@/lib/nutrition/config";
import { MAX_MEALS } from "@/lib/nutrition/config-form";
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

      <section className="card space-y-4">
        <div>
          <h2 className="font-semibold">5. Comidas del día</h2>
          <p className="hint">
            Cómo se reparten las calorías y los macros. Los % tienen que sumar 100. Dejá vacías las filas que no uses.
          </p>
        </div>
        <div className="space-y-3">
          {Array.from({ length: MAX_MEALS }, (_, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto] gap-3 sm:grid-cols-[2fr_2fr_1fr]">
              <label className="col-span-2 block text-sm sm:col-span-1">
                <span className="mb-1 block text-muted">Comida {i + 1}</span>
                <input name={`meals.${i}.name`} defaultValue={v[`meals.${i}.name`]} className="input" />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-muted">Tipo</span>
                <select name={`meals.${i}.kind`} defaultValue={v[`meals.${i}.kind`]} className="input">
                  {MEAL_KINDS.map((k) => <option key={k} value={k}>{MEAL_KIND_LABELS[k]}</option>)}
                </select>
              </label>
              {num(`meals.${i}.pct`, "% del día", { suffix: "%" })}
            </div>
          ))}
        </div>
        {errorsFor("meals")}
        <div className="grid gap-3 sm:grid-cols-2">
          {num("addedFatSharePct", "Grasas que se cubren con aceite, palta, frutos secos", { suffix: "%" })}
          {num("vegetablesMinG", "Verduras mínimas por comida principal", { suffix: "g" })}
        </div>
        {errorsFor("addedFatSharePct")}
        {errorsFor("vegetablesMinG")}
        <p className="hint">El resto de las grasas de cada comida lo aportan las proteínas y los carbohidratos.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {num("proteinEvenPct", "Proteína repartida en partes iguales entre comidas", { suffix: "%" })}
        </div>
        {errorsFor("proteinEvenPct")}
        <p className="hint">
          0 % = la proteína sigue el % de calorías de cada comida. 100 % = la misma cantidad en todas. Los carbohidratos
          de cada comida se ajustan para que sus calorías no cambien.
        </p>
      </section>

      <button type="submit" disabled={pending} className="btn">Guardar nueva versión</button>
    </form>
  );
}
