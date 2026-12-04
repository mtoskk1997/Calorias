import Link from "next/link";
import { redirect } from "next/navigation";
import { addDays, APP_TIMEZONE, dayLabel, isIsoDay, todayIn } from "@/lib/date";
import { diverseOptions, FOOD_GROUP_LABELS, formatGrams, formatPortion, type Macros } from "@/lib/nutrition/exchanges";
import { dayStatus, remainingMacros, suggestCompletions, sumMacros } from "@/lib/nutrition/plate";
import { listActiveFoods } from "@/server/foods";
import { listDay } from "@/server/meal-log";
import { getPlanDetail } from "@/server/profile";
import { requireUser } from "@/server/session";
import { addSuggestion, deleteMealItem } from "./actions";
import { AddFoodForm } from "./add-food-form";

const fmt = (n: number) => Math.round(n).toLocaleString("es-AR");
const SUGGESTIONS_PER_GROUP = 3;
const GROUP_NAME = { protein: "proteína", carb: "carbohidratos", fat: "grasas" } as const;

export default async function HoyPage({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  const user = await requireUser();
  const today = todayIn(APP_TIMEZONE);
  const { fecha } = await searchParams;
  const day = isIsoDay(fecha) && fecha <= today ? fecha : today;

  const [plan, foods, items] = await Promise.all([getPlanDetail(user.id), listActiveFoods(), listDay(user.id, day)]);
  if (!plan) redirect("/perfil");
  const { detail: p, config } = plan;

  const dailyTarget: Macros = { kcal: p.targetKcal, proteinG: p.proteinG, carbsG: p.carbsG, fatG: p.fatG };
  const consumed = sumMacros(items);
  const left = remainingMacros(dailyTarget, consumed);
  const status = dayStatus(dailyTarget.kcal, consumed.kcal);
  const foodOptions = foods.map(({ id, name, group, unitName, unitG }) => ({ id, name, group, unitName, unitG }));

  const mealNames = config.meals.map((m) => m.name);
  const orphan = items.filter((i) => !mealNames.includes(i.meal));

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

function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const over = value > max * 1.05;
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
