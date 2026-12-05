"use client";

import { useActionState, useState } from "react";
import { ACTIVITIES, INTENSITIES } from "@/lib/training/activities";
import { EXTRA_SETS, workoutField } from "@/lib/training/workout-form";
import { type SaveWorkoutState, saveWorkout } from "./actions";

export interface OptionView {
  key: string;
  name: string;
  bodyweight: boolean;
  perDumbbell: boolean;
  suggestion: string;
  suggestedKg: number | null;
  /** "3×10 con 60 kg (12/11)" */
  last: string | null;
}

export interface SlotView {
  options: OptionView[];
  sets: number;
  reps: [number, number];
}

const kgText = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 });

export function WorkoutForm({
  routine,
  routineDay,
  slots,
  today,
}: {
  routine: string;
  routineDay: string;
  slots: SlotView[];
  today: string;
}) {
  const [state, action, pending] = useActionState<SaveWorkoutState, FormData>(saveWorkout, {});

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="routine" value={routine} />
      <input type="hidden" name="routineDay" value={routineDay} />

      {slots.map((slot, i) => (
        <SlotFields key={i} index={i} slot={slot} />
      ))}

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="w-day" className="label">Fecha</label>
          <input id="w-day" type="date" name="day" defaultValue={today} max={today} className="input" required />
        </div>
        <div>
          <label htmlFor="w-min" className="label">Minutos en total</label>
          <input id="w-min" name="minutes" inputMode="numeric" defaultValue="60" className="input" required />
        </div>
        <div>
          <label htmlFor="w-int" className="label">Ritmo</label>
          <select id="w-int" name="intensity" defaultValue="moderate" className="input">
            {INTENSITIES.map((i) => (
              <option key={i} value={i}>{ACTIVITIES.gym.intensityLabels[i]}</option>
            ))}
          </select>
        </div>
      </div>

      <button type="submit" className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? "Guardando…" : "Guardar entrenamiento"}
      </button>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <p className="hint">Se suma como actividad del día (kcal y entrenamientos de la semana).</p>
    </form>
  );
}

function SlotFields({ index: i, slot }: { index: number; slot: SlotView }) {
  const [key, setKey] = useState(slot.options[0].key);
  const opt = slot.options.find((o) => o.key === key) ?? slot.options[0];
  const rows = slot.sets + EXTRA_SETS;
  const kgLabel = opt.bodyweight ? "Lastre (kg)" : opt.perDumbbell ? "kg c/u" : "kg";

  return (
    <fieldset className="rounded-md border border-border p-3">
      <legend className="px-1 font-medium">
        {slot.options.length === 1 ? opt.name : `Ejercicio ${i + 1}`}
      </legend>
      {slot.options.length > 1 ? (
        <div>
          <label htmlFor={`ex-${i}`} className="sr-only">Ejercicio</label>
          <select
            id={`ex-${i}`}
            name={workoutField.exercise(i)}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            className="input"
          >
            {slot.options.map((o) => (
              <option key={o.key} value={o.key}>{o.name}</option>
            ))}
          </select>
        </div>
      ) : (
        <input type="hidden" name={workoutField.exercise(i)} value={key} />
      )}

      <p className="mt-2 text-sm">
        {slot.sets} series de {slot.reps[0]} a {slot.reps[1]} repeticiones
      </p>
      {opt.last && <p className="text-sm text-muted">Última vez: {opt.last}</p>}
      <p className="text-sm text-accent">{opt.suggestion}</p>

      {/* key: al cambiar de ejercicio se reinician los valores precargados. */}
      <div key={key} className="mt-2 grid grid-cols-[auto_1fr_1fr] items-center gap-x-2 gap-y-1 text-sm">
        <span />
        <span className="text-muted">Repeticiones</span>
        <span className="text-muted">{kgLabel}</span>
        {Array.from({ length: rows }, (_, n) => {
          const extra = n >= slot.sets;
          const label = extra ? "Extra" : `Serie ${n + 1}`;
          return (
            <div key={n} className="contents">
              <span className={extra ? "text-muted" : ""}>{label}</span>
              <input
                name={workoutField.reps(i, n)}
                inputMode="numeric"
                className="input py-1"
                aria-label={`${opt.name}, ${label.toLowerCase()}: repeticiones`}
              />
              <input
                name={workoutField.kg(i, n)}
                inputMode="decimal"
                defaultValue={!extra && opt.suggestedKg != null ? kgText(opt.suggestedKg) : ""}
                className="input py-1"
                aria-label={`${opt.name}, ${label.toLowerCase()}: ${kgLabel}`}
              />
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
