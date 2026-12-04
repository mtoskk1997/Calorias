"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FOOD_GROUP_LABELS, FOOD_GROUPS } from "@/lib/nutrition/exchanges";
import { type FoodFormState, saveFood } from "./actions";

export function FoodForm({ initial }: { initial: Record<string, string> }) {
  const [state, action, pending] = useActionState<FoodFormState, FormData>(saveFood, {});
  const v = state.values ?? initial;
  const e = state.errors ?? {};

  const field = (name: keyof NonNullable<FoodFormState["errors"]>, label: string, hint?: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} defaultValue={v[name]} aria-invalid={!!e[name]} className="input aria-invalid:border-danger" {...extra} />
      {e[name] ? <p className="error">{e[name]}</p> : hint && <p className="hint">{hint}</p>}
    </div>
  );
  const check = (name: "forMain" | "forSnack" | "active", label: string) => (
    <label className="flex items-center gap-2">
      <input type="checkbox" name={name} defaultChecked={v[name] === "on"} />
      {label}
    </label>
  );

  return (
    <form action={action} className="card space-y-5" noValidate>
      {v.id && <input type="hidden" name="id" value={v.id} />}
      {field("name", "Nombre", "Indicá si es crudo o cocido cuando cambie el peso (arroz, fideos, carnes).")}

      <div>
        <label htmlFor="group" className="label">Grupo</label>
        <select id="group" name="group" defaultValue={v.group} className="input">
          {FOOD_GROUPS.map((g) => <option key={g} value={g}>{FOOD_GROUP_LABELS[g]}</option>)}
        </select>
        {e.group && <p className="error">{e.group}</p>}
      </div>

      <fieldset>
        <legend className="label">Valores cada 100 g</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {field("kcal", "Calorías (kcal)", undefined, { inputMode: "decimal" })}
          {field("proteinG", "Proteína (g)", undefined, { inputMode: "decimal" })}
          {field("carbsG", "Carbohidratos (g)", undefined, { inputMode: "decimal" })}
          {field("fatG", "Grasas (g)", undefined, { inputMode: "decimal" })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Unidad práctica (opcional)</legend>
        <div className="grid grid-cols-2 gap-3">
          {field("unitName", "Nombre de la unidad", "En singular: huevo, cucharada, banana")}
          {field("unitG", "Peso de 1 unidad (g)", undefined, { inputMode: "decimal" })}
        </div>
      </fieldset>

      {field("maxPortionG", "Porción máxima por comida (g, opcional)", "Lo máximo razonable en una comida (3 huevos = 150 g). Si no alcanza para la meta, la app sugiere completar con otro alimento.", { inputMode: "decimal" })}

      <fieldset className="space-y-2">
        <legend className="label">Se ofrece en</legend>
        {check("forMain", "Almuerzo y cena")}
        {check("forSnack", "Desayuno y merienda")}
        {e.forSnack && <p className="error">{e.forSnack}</p>}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        {field("sortOrder", "Orden en la lista", "Menor = aparece primero", { inputMode: "numeric" })}
        {field("source", "Fuente de los datos")}
      </div>

      {check("active", "Activo (aparece en los planes)")}

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn">Guardar alimento</button>
        <Link href="/admin/alimentos" className="btn-secondary">Cancelar</Link>
      </div>
    </form>
  );
}
