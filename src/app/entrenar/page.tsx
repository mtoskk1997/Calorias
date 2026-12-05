import Link from "next/link";
import { redirect } from "next/navigation";
import { APP_TIMEZONE, dayLabel, todayIn } from "@/lib/date";
import {
  exercise,
  type ExerciseKey,
  isExerciseKey,
  nextRoutineDay,
  ROUTINE_KEYS,
  ROUTINES,
  type SetLog,
  suggestNext,
} from "@/lib/training/routines";
import { getPlanDetail, getProfile } from "@/server/profile";
import { requireUser } from "@/server/session";
import { getLastSets, getLastWorkout, listWorkouts, resolveRoutine } from "@/server/training";
import { chooseRoutine, deleteWorkout } from "./actions";
import { type SlotView, WorkoutForm } from "./workout-form";

const kgText = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 });

/** "3×10 con 60 kg", o "10, 9, 8 con 60 kg" si las series no fueron iguales. */
function summarize(sets: SetLog[]): string {
  if (sets.length === 0) return "";
  const reps = sets.map((s) => s.reps);
  const same = reps.every((r) => r === reps[0]);
  const repsText = same ? `${sets.length}×${reps[0]}` : reps.join(", ");
  const weights = [...new Set(sets.map((s) => s.weightKg ?? 0))];
  if (weights.length === 1 && weights[0] === 0) return repsText;
  const w = weights.length === 1 ? `${kgText(weights[0])} kg` : `${weights.map(kgText).join("/")} kg`;
  return `${repsText} con ${w}`;
}

export default async function EntrenarPage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string; guardado?: string }>;
}) {
  const user = await requireUser();
  const [plan, profileRow] = await Promise.all([getPlanDetail(user.id), getProfile(user.id)]);
  if (!plan || !profileRow) redirect("/perfil");
  const { dia, guardado } = await searchParams;
  const today = todayIn(APP_TIMEZONE);

  const gymDays = plan.config.activity[plan.detail.goal].gymDays[0];
  const { key: routineKey, suggested } = resolveRoutine(profileRow.routine, gymDays);
  const routine = ROUTINES[routineKey];
  const last = await getLastWorkout(user.id, routineKey);
  const next = nextRoutineDay(routine, last?.routineDay ?? null);
  const current = routine.days.find((d) => d.key === dia) ?? next;

  const allOptions = [...new Set(current.slots.flatMap((s) => s.options))];
  const [lastSets, history] = await Promise.all([getLastSets(user.id, allOptions), listWorkouts(user.id)]);

  const slots: SlotView[] = current.slots.map((slot) => ({
    sets: slot.sets,
    reps: slot.reps,
    options: slot.options.map((key) => {
      const ex = exercise(key);
      const prev = lastSets.get(key);
      const s = suggestNext(ex, slot, prev?.sets ?? null);
      return {
        key,
        name: ex.name,
        bodyweight: !!ex.bodyweight,
        perDumbbell: !!ex.perDumbbell,
        suggestion: s.text,
        suggestedKg: s.weightKg,
        last: prev ? `${summarize(prev.sets)} (${dayLabel(prev.day, today)})` : null,
      };
    }),
  }));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Entrenar</h1>

      {guardado && (
        <p className="rounded-md bg-background p-3 text-sm text-accent" role="status">
          Entrenamiento guardado. También quedó registrado como actividad del día.
        </p>
      )}

      <section className="card space-y-3" aria-labelledby="rutina">
        <h2 id="rutina" className="text-lg font-semibold">Tu rutina: {routine.label}</h2>
        <p className="text-muted">{routine.description}</p>
        <form action={chooseRoutine} className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="routine" className="label">Cambiar rutina</label>
            <select id="routine" name="routine" defaultValue={routineKey} className="input">
              {ROUTINE_KEYS.map((k) => (
                <option key={k} value={k}>
                  {ROUTINES[k].label}
                  {k === suggested ? " (sugerida para tu plan)" : ""}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-secondary">Usar esta rutina</button>
        </form>
        <p className="hint">
          Cómo progresar: con el mismo peso, sumá repeticiones hasta llegar al tope del rango en todas las series; ahí subí el
          peso y volvé al mínimo. Dejá 1 o 2 repeticiones en reserva en cada serie.
          {plan.detail.goal !== "bulk" &&
            " En déficit es normal progresar más lento: lo importante es no perder fuerza."}
        </p>
      </section>

      <section className="card space-y-4" aria-labelledby="sesion">
        <div>
          <h2 id="sesion" className="text-lg font-semibold">
            {current.name}
            {current.key === next.key && <span className="font-normal text-muted"> · te toca hoy</span>}
          </h2>
          <nav aria-label="Días de la rutina" className="mt-2 flex flex-wrap gap-2">
            {routine.days.map((d) => (
              <Link
                key={d.key}
                href={`/entrenar?dia=${d.key}`}
                aria-current={d.key === current.key ? "page" : undefined}
                className={`rounded-md border px-3 py-1 text-sm ${d.key === current.key ? "border-accent font-medium" : "border-border text-muted hover:text-foreground"}`}
              >
                {d.name}
              </Link>
            ))}
          </nav>
        </div>
        <WorkoutForm key={`${routineKey}-${current.key}`} routine={routineKey} routineDay={current.key} slots={slots} today={today} />
      </section>

      <section className="card" aria-labelledby="historial">
        <h2 id="historial" className="text-lg font-semibold">Últimos entrenamientos</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-muted">Todavía no registraste entrenamientos. Anotá el primero arriba.</p>
        ) : (
          <ul className="mt-2">
            {history.map((w) => {
              const r = ROUTINES[w.routine as keyof typeof ROUTINES];
              const dayName = r?.days.find((d) => d.key === w.routineDay)?.name ?? w.routineDay;
              const byExercise = new Map<string, SetLog[]>();
              for (const s of w.sets) byExercise.set(s.exercise, [...(byExercise.get(s.exercise) ?? []), s]);
              return (
                <li key={w.id} className="flex items-start gap-3 border-b border-border py-3 last:border-0">
                  <div className="mr-auto min-w-0">
                    <p className="first-letter:uppercase">
                      {dayLabel(w.day, today)} · {dayName}
                      <span className="text-sm text-muted"> · {Math.round(w.minutes)} min</span>
                    </p>
                    <ul className="text-sm text-muted">
                      {[...byExercise].map(([key, sets]) => (
                        <li key={key}>
                          {isExerciseKey(key) ? exercise(key as ExerciseKey).name : key}: {summarize(sets)}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <form action={deleteWorkout}>
                    <input type="hidden" name="id" value={w.id} />
                    <button
                      type="submit"
                      className="rounded px-2 py-1 text-sm text-muted hover:text-danger"
                      aria-label={`Borrar entrenamiento del ${dayLabel(w.day, today)}`}
                    >
                      Borrar
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
