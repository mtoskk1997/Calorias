"use client";

import { useActionState, useRef, useState } from "react";
import { FOOD_GROUP_LABELS, FOOD_GROUPS, type FoodGroup } from "@/lib/nutrition/exchanges";
import { type AddItemState, addMealItem } from "./actions";

export interface FoodOption {
  id: number;
  name: string;
  group: FoodGroup;
  unitName: string | null;
  unitG: number | null;
}

type Props = { day: string; meal: string; foods: FoodOption[] };

export function AddFoodForm(props: Props) {
  const [state, action, pending] = useActionState<AddItemState, FormData>(addMealItem, {});
  // Al agregar con éxito cambia `ok` y se vuelve a montar el formulario vacío.
  return <Fields key={state.ok ?? 0} {...props} state={state} action={action} pending={pending} />;
}

function Fields({
  day,
  meal,
  foods,
  state,
  action,
  pending,
}: Props & { state: AddItemState; action: (f: FormData) => void; pending: boolean }) {
  const [foodId, setFoodId] = useState("");
  const [unit, setUnit] = useState<"g" | "unit">("g");
  const amountRef = useRef<HTMLInputElement>(null);
  const selected = foods.find((f) => String(f.id) === foodId);
  const id = `${meal}-${day}`.replace(/\W/g, "");

  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="meal" value={meal} />
      <input type="hidden" name="unit" value={selected?.unitName ? unit : "g"} />
      <div className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[2fr_1fr_auto]">
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor={`food-${id}`} className="sr-only">Alimento</label>
          <select
            id={`food-${id}`}
            name="foodId"
            value={foodId}
            onChange={(e) => {
              setFoodId(e.target.value);
              const f = foods.find((x) => String(x.id) === e.target.value);
              setUnit(f?.unitName ? "unit" : "g");
              amountRef.current?.focus();
            }}
            className="input"
            required
          >
            <option value="">Agregar un alimento…</option>
            {FOOD_GROUPS.map((g) => (
              <optgroup key={g} label={FOOD_GROUP_LABELS[g]}>
                {foods.filter((f) => f.group === g).map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={`amount-${id}`} className="sr-only">Cantidad</label>
          <input
            ref={amountRef}
            id={`amount-${id}`}
            name="amount"
            inputMode="decimal"
            placeholder={unit === "unit" ? "1" : "100"}
            className="input w-24 tabular-nums"
            required
          />
          {selected?.unitName ? (
            <select
              aria-label="Unidad"
              value={unit}
              onChange={(e) => setUnit(e.target.value as "g" | "unit")}
              className="input w-auto"
            >
              <option value="unit">{selected.unitName}</option>
              <option value="g">g</option>
            </select>
          ) : (
            <span className="text-muted">g</span>
          )}
        </div>
        <button type="submit" disabled={pending || !foodId} className="btn">Agregar</button>
      </div>
      {state.error && <p className="error" role="alert">{state.error}</p>}
    </form>
  );
}
