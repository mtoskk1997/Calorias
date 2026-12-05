import Link from "next/link";
import { redirect } from "next/navigation";
import { addDays, APP_TIMEZONE, dayLabel, isIsoDay, todayIn } from "@/lib/date";
import { diverseOptions, FOOD_GROUP_LABELS, formatGrams, formatPortion, type Macros } from "@/lib/nutrition/exchanges";
import { dayStatus, remainingMacros, suggestCompletions, sumMacros } from "@/lib/nutrition/plate";
import { listActiveFoods } from "@/server/foods";
import { listDay } from "@/server/meal-log";
import { ACTIVITIES, ACTIVITY_LABELS, type ActivityType, isGymSession, stepsKcal, walkMinutesToBurn, weekStart } from "@/lib/training/activities";
import { listActivities } from "@/server/activity";
import { getPlanDetail, getProfile } from "@/server/profile";
import { requireUser } from "@/server/session";
import { addSuggestion, deleteActivity, deleteMealItem } from "./actions";
import { AddActivityForm } from "./add-activity-form";
import { AddFoodForm } from "./add-food-form";
import { PhotoMeal } from "./photo-meal";
import { photoEnabled } from "@/server/photo";

const fmt = (n: number) => Math.round(n).toLocaleString("es-AR");
const SUGGESTIONS_PER_GROUP = 3;
/** Más que esto de caminata extra no es un consejo razonable. */
const MAX_COMPENSATE_MIN = 90;
const GROUP_NAME = { protein: "proteína", carb: "carbohidratos", fat: "grasas" } as const;

export default async function HoyPage({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  const user = await requireUser();
  const today = todayIn(APP_TIMEZONE);
  const { fecha } = await searchParams;
  const day = isIsoDay(fecha) && fecha <= today ? fecha : today;

  const monday = weekStart(day);
  const [plan, foods, items, profileRow, weekActivities] = await Promise.all([
    getPlanDetail(user.id),
    listActiveFoods(),
    listDay(user.id, day),
    getProfile(user.id),
    listActivities(user.id, monday, addDays(monday, 6)),
  ]);
  if (!plan || !profileRow) redirect("/perfil");
  const { detail: p, config } = plan;

  const dailyTarget: Macros = { kcal: p.targetKcal, proteinG: p.proteinG, carbsG: p.carbsG, fatG: p.fatG };
  const consumed = sumMacros(items);
  const left = remainingMacros(dailyTarget, consumed);
  const status = dayStatus(dailyTarget.kcal, consumed.kcal);
  const foodOptions = foods.map(({ id, name, group, unitName, unitG }) => ({ id, name, group, unitName, unitG }));

  const activities = weekActivities.filter((a) => a.day === day);
  const burned = activities.reduce((t, a) => t + a.kcal, 0);
  const stepsToday = activities.reduce((t, a) => t + (a.steps ?? 0), 0);
  const gymDaysWeek = new Set(weekActivities.filter((a) => isGymSession(a.type as ActivityType)).map((a) => a.day)).size;
  const goalActivity = config.activity[p.goal];
  const stepsGoal = goalActivity.steps?.[0] ?? null;
  const stepsGoalKcal = stepsGoal ? stepsKcal(stepsGoal, plan.weightKg, profileRow.heightCm) : null;
  const gymGoal = goalActivity.gymDays[0];
  const compensateMin = walkMinutesToBurn(Math.max(0, -left.kcal), plan.weightKg);

  const mealNames = config.meals.map((m) => m.name);
  const orphan = items.filter((i) => !mealNames.includes(i.meal));
  const withPhoto = photoEnabled();
  const photoFoods = foods.map(({ id, name }) => ({ id, name }));

  return (
    <div className="space-y-6">
      <nav className="flex items-center justify-between" aria-label="Cambiar de día">
        <Link href={`/hoy?fecha=${addDays(day, -1)}`} className="btn-secondary px-3" aria-label="Día anterior">←</Link>
        <h1 className="text-xl font-semibold first-letter:uppercase">{dayLabel(day, today)}</h1>
        {day < today ? (
          <Link href={day === addDays(today, -1) ? "/hoy" : `/hoy?fecha=${addDays(day, 1)}`} className="btn-secondary px-3" aria-label="Día siguiente">→</Link>
        ) : (
          <span className="w-11" />
        )}
      </nav>

      <section className="card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-3xl font-semibold tabular-nums">
            {fmt(consumed.kcal)} <span className="text-lg font-normal text-muted">/ {fmt(dailyTarget.kcal)} kcal</span>
          </p>
          <p className={status === "over" ? "text-danger" : "text-muted"}>
            {left.kcal >= 0 ? `Te quedan ${fmt(left.kcal)} kcal` : `Te pasaste ${fmt(-left.kcal)} kcal`}
          </p>
        </div>
        <Bar value={consumed.kcal} max={dailyTarget.kcal} label="Calorías" />
        <div className="mt-4 grid grid-cols-3 gap-3">
          <MacroBar name="Proteína" value={consumed.proteinG} max={dailyTarget.proteinG} />
          <MacroBar name="Carbohidratos" value={consumed.carbsG} max={dailyTarget.carbsG} />
          <MacroBar name="Grasas" value={consumed.fatG} max={dailyTarget.fatG} />
        </div>
        {status === "over" && p.goal !== "bulk" && (
          <p className="mt-3 text-sm text-danger">
            Hoy te pasaste de tu meta. No compenses comiendo muy poco mañana: volvé al plan normal.
          </p>
        )}
      </section>

      {config.meals.map((meal) => {
        const mealItems = items.filter((i) => i.meal === meal.name);
        const target: Macros = {
          kcal: Math.round(dailyTarget.kcal * (meal.pct / 100)),
          proteinG: Math.round(dailyTarget.proteinG * (meal.pct / 100)),
          carbsG: Math.round(dailyTarget.carbsG * (meal.pct / 100)),
          fatG: Math.round(dailyTarget.fatG * (meal.pct / 100)),
        };
        const mealConsumed = sumMacros(mealItems);
        const mealLeft = remainingMacros(target, mealConsumed);
        const suggestions = suggestCompletions(mealLeft, foods, meal.kind, mealItems.map((i) => i.foodId));

        return (
          <section key={meal.name} className="card" aria-labelledby={`meal-${meal.name}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`meal-${meal.name}`} className="text-lg font-semibold">{meal.name}</h2>
              <p className="tabular-nums text-muted">
                {fmt(mealConsumed.kcal)} / {fmt(target.kcal)} kcal
              </p>
            </div>

            {mealItems.length > 0 && (
              <ul className="mt-2">
                {mealItems.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 border-b border-border py-2 last:border-0">
                    <div className="mr-auto min-w-0">
                      <p>{i.foodName}</p>
                      <p className="text-sm text-muted tabular-nums">
                        {formatGrams(foods.find((f) => f.id === i.foodId) ?? { unitName: null, unitG: null }, i.grams)} · {fmt(i.kcal)} kcal · P {fmt(i.proteinG)} · C {fmt(i.carbsG)} · G {fmt(i.fatG)}
                      </p>
                    </div>
                    <form action={deleteMealItem}>
                      <input type="hidden" name="id" value={i.id} />
                      <button type="submit" className="rounded px-2 py-1 text-sm text-muted hover:text-danger" aria-label={`Quitar ${i.foodName}`}>
                        Quitar
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}

            <AddFoodForm day={day} meal={meal.name} foods={foodOptions.filter((f) => {
              const full = foods.find((x) => x.id === f.id)!;
              return f.group === "vegetable" || (meal.kind === "main" ? full.forMain : full.forSnack);
            })} />
            {withPhoto && <PhotoMeal day={day} meal={meal.name} foods={photoFoods} />}

            {suggestions.length > 0 ? (
              <div className="mt-4 space-y-3 rounded-md bg-background p-3">
                <p className="text-sm font-medium">
                  {mealItems.length === 0 ? "Para esta comida necesitás" : "Te falta"}:{" "}
                  <span className="font-normal text-muted">
                    {suggestions.map((s) => `${s.targetG} g de ${GROUP_NAME[s.group]}`).join(" · ")}
                  </span>
                </p>
                {suggestions.map((s) => (
                  <div key={s.group}>
                    <p className="text-sm text-muted">{FOOD_GROUP_LABELS[s.group]}:</p>
                    <ul>
                      {diverseOptions(s.options, SUGGESTIONS_PER_GROUP).map((o) => (
                        <li key={o.food.id} className="flex items-center gap-2 py-1">
                          <span className="mr-auto text-sm">
                            {o.food.name} — <span className="tabular-nums font-medium">{formatPortion(o)}</span>
                            {o.partial && <span className="text-muted"> (cubre {o.coversG} g)</span>}
                          </span>
                          <form action={addSuggestion}>
                            <input type="hidden" name="day" value={day} />
                            <input type="hidden" name="meal" value={meal.name} />
                            <input type="hidden" name="foodId" value={o.food.id} />
                            <input type="hidden" name="amount" value={o.grams} />
                            <input type="hidden" name="unit" value="g" />
                            <button type="submit" className="btn-secondary px-2 py-1 text-sm" aria-label={`Agregar ${formatPortion(o)} de ${o.food.name}`}>
                              + Agregar
                            </button>
                          </form>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              mealItems.length > 0 && (
                <p className="mt-3 text-sm text-accent">
                  {mealLeft.kcal < -target.kcal * 0.1
                    ? `Esta comida pasó su meta por ${fmt(-mealLeft.kcal)} kcal.`
                    : "Comida completa."}
                </p>
              )
            )}
          </section>
        );
      })}

      <section className="card" aria-labelledby="actividad">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="actividad" className="text-lg font-semibold">Actividad</h2>
          <p className="tabular-nums text-muted">{fmt(burned)} kcal quemadas</p>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {stepsGoal ? (
            <div>
              <p className="text-sm text-muted">Pasos</p>
              <p className="tabular-nums">
                <span className="font-medium">{fmt(stepsToday)}</span>
                <span className="text-sm text-muted"> / {fmt(stepsGoal)}</span>
              </p>
              <Bar value={stepsToday} max={stepsGoal} label="Pasos" goal />
              <p className="hint mt-1">La meta de pasos equivale a ~{fmt(stepsGoalKcal ?? 0)} kcal.</p>
            </div>
          ) : (
            <div>
              <p className="text-sm text-muted">Pasos</p>
              <p className="tabular-nums font-medium">{fmt(stepsToday)}</p>
              <p className="hint mt-1">En volumen no hay meta de pasos: caminá lo habitual.</p>
            </div>
          )}
          {gymGoal > 0 && (
            <div>
              <p className="text-sm text-muted">Entrenamientos esta semana</p>
              <p className="tabular-nums">
                <span className="font-medium">{gymDaysWeek}</span>
                <span className="text-sm text-muted"> / {gymGoal} días</span>
              </p>
              <Bar value={gymDaysWeek} max={gymGoal} label="Entrenamientos de la semana" goal />
            </div>
          )}
        </div>

        {activities.length > 0 && (
          <ul className="mt-3">
            {activities.map((a) => {
              const t = a.type as ActivityType;
              const detail =
                t === "steps"
                  ? `${fmt(a.steps ?? 0)} pasos`
                  : [
                      `${fmt(a.minutes)} min`,
                      a.distanceKm ? `${a.distanceKm.toLocaleString("es-AR")} km` : null,
                      a.intensity && t in ACTIVITIES ? ACTIVITIES[t as Exclude<ActivityType, "steps">].intensityLabels[a.intensity as "light"] : null,
                    ]
                      .filter(Boolean)
                      .join(" · ");
              return (
                <li key={a.id} className="flex items-center gap-3 border-b border-border py-2 last:border-0">
                  <div className="mr-auto min-w-0">
                    <p>{ACTIVITY_LABELS[t] ?? a.type}</p>
                    <p className="text-sm text-muted tabular-nums">{detail} · {fmt(a.kcal)} kcal</p>
                  </div>
                  <form action={deleteActivity}>
                    <input type="hidden" name="id" value={a.id} />
                    <button type="submit" className="rounded px-2 py-1 text-sm text-muted hover:text-danger" aria-label={`Quitar ${ACTIVITY_LABELS[t] ?? a.type}`}>
                      Quitar
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}

        <AddActivityForm day={day} />
        <p className="hint mt-2">
          ¿Fuiste al gimnasio? Anotalo en <Link href="/entrenar" className="underline">Entrenar</Link> con tus series: se suma acá solo.
        </p>

        {status === "over" && p.goal !== "bulk" && (
          <p className="mt-3 text-sm">
            {compensateMin <= MAX_COMPENSATE_MIN
              ? `Para compensar las ${fmt(-left.kcal)} kcal de más: ~${compensateMin} min de caminata rápida${burned > 0 ? ", además de lo que ya registraste" : ""}.`
              : `Las ${fmt(-left.kcal)} kcal de más no se compensan razonablemente caminando hoy. Seguí con el plan normal mañana.`}
          </p>
        )}
        <p className="hint mt-3">
          Tu plan ya cuenta la actividad prevista (pasos y entrenamientos), así que lo que quemás no se suma a lo que podés comer:
          sirve para ver si cumplís esa actividad. Las kcal son estimadas (±20 %).
        </p>
      </section>

      {orphan.length > 0 && (
        <section className="card">
          <h2 className="text-lg font-semibold">Otras comidas</h2>
          <p className="hint">Registradas en comidas que ya no están en tu plan.</p>
          <ul className="mt-2">
            {orphan.map((i) => (
              <li key={i.id} className="flex items-center gap-3 border-b border-border py-2 last:border-0">
                <span className="mr-auto">{i.meal}: {i.foodName} ({fmt(i.grams)} g, {fmt(i.kcal)} kcal)</span>
                <form action={deleteMealItem}>
                  <input type="hidden" name="id" value={i.id} />
                  <button type="submit" className="text-sm text-muted hover:text-danger">Quitar</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** `goal`: barra de una meta a alcanzar (pasarse está bien), no de un tope. */
function Bar({ value, max, label, goal = false }: { value: number; max: number; label: string; goal?: boolean }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const over = !goal && value > max * 1.05;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
      className="mt-3 h-2 overflow-hidden rounded-full bg-border"
    >
      <div className={`h-full rounded-full ${over ? "bg-danger" : "bg-accent"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function MacroBar({ name, value, max }: { name: string; value: number; max: number }) {
  return (
    <div>
      <p className="text-sm text-muted">{name}</p>
      <p className="tabular-nums">
        <span className="font-medium">{fmt(value)}</span>
        <span className="text-sm text-muted"> / {fmt(max)} g</span>
      </p>
      <Bar value={value} max={max} label={name} />
    </div>
  );
}
