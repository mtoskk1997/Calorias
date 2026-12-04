import Link from "next/link";
import type { NutritionConfig } from "@/lib/nutrition/config";
import {
  buildMealPlans,
  FOOD_GROUP_LABELS,
  type Food,
  formatPortion,
  type MealGroupOptions,
  type Macros,
} from "@/lib/nutrition/exchanges";

const VISIBLE_OPTIONS = 4;
const fmt = (n: number) => n.toLocaleString("es-AR");

const GROUP_TITLE: Record<MealGroupOptions["group"], { title: string; macro: string }> = {
  protein: { title: "Proteína", macro: "de proteína" },
  carb: { title: "Carbohidratos", macro: "de carbohidratos" },
  fat: { title: "Grasas", macro: "de grasas" },
};

export function Meals({ daily, foods, config }: { daily: Macros; foods: Food[]; config: NutritionConfig }) {
  const plans = buildMealPlans(daily, foods, config);
  const vegetables = foods.filter((f) => f.group === "vegetable").map((f) => f.name.split(",")[0].toLowerCase());

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-xl font-semibold">Tus comidas</h2>
        <p className="text-muted">
          Guía de referencia: en cada comida, una opción de cada grupo cubre tu meta. Para armar tu plato
          con lo que tenés y ver cuánto te falta, usá <Link href="/hoy" className="underline">Hoy</Link>. Pesá los
          alimentos en el estado que dice (crudo o cocido): cambia mucho.
        </p>
      </div>

      {plans.map((p, i) => (
        <details key={p.meal.name} open={i === 0} className="card group/meal">
          <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-lg font-semibold">{p.meal.name}</span>
            <span className="tabular-nums">{fmt(p.target.kcal)} kcal</span>
            <span className="text-sm text-muted tabular-nums">
              P {p.target.proteinG} g · C {p.target.carbsG} g · G {p.target.fatG} g
            </span>
            <span aria-hidden className="ml-auto text-muted transition-transform group-open/meal:rotate-180">▾</span>
          </summary>

          <div className="mt-4 space-y-5">
            {p.groups.map((g) => (
              <div key={g.group}>
                <h3 className="font-medium">
                  {GROUP_TITLE[g.group].title}{" "}
                  <span className="font-normal text-muted">
                    — elegí una ({g.targetG} g {GROUP_TITLE[g.group].macro})
                  </span>
                </h3>
                {g.options.length === 0 ? (
                  <p className="hint">No hay alimentos cargados para este grupo en esta comida.</p>
                ) : (
                  <OptionList options={g.options} />
                )}
                {g.options.some((o) => o.partial) && (
                  <p className="hint">Las que dicen &ldquo;cubre&rdquo; no alcanzan solas: completá con otra opción.</p>
                )}
                {g.group === "fat" && (
                  <p className="hint">
                    Si elegiste una proteína con grasa (huevo, salmón, carne picada), usá la mitad de esta porción.
                  </p>
                )}
              </div>
            ))}

            {p.vegetablesMinG > 0 && (
              <div>
                <h3 className="font-medium">
                  Verduras <span className="font-normal text-muted">— al menos {p.vegetablesMinG} g, libres</span>
                </h3>
                <p className="text-sm text-muted">{vegetables.join(", ")}.</p>
              </div>
            )}
          </div>
        </details>
      ))}
    </section>
  );
}

function OptionList({ options }: { options: MealGroupOptions["options"] }) {
  const row = (o: MealGroupOptions["options"][number]) => (
    <li key={o.food.id} className="flex items-baseline justify-between gap-3 border-b border-border py-1.5 last:border-0">
      <span>
        {o.food.name}
        {o.food.group === "fruit" && <span className="ml-1.5 text-xs text-muted whitespace-nowrap">({FOOD_GROUP_LABELS.fruit.toLowerCase()})</span>}
      </span>
      <span className="shrink-0 text-right tabular-nums">
        <span className="block font-medium">{formatPortion(o)}</span>
        <span className="block text-sm text-muted">
          {o.partial ? `cubre ${o.coversG} g · ` : ""}
          {fmt(o.kcal)} kcal
        </span>
      </span>
    </li>
  );
  const first = options.slice(0, VISIBLE_OPTIONS);
  const rest = options.slice(VISIBLE_OPTIONS);
  return (
    <>
      <ul className="mt-1">{first.map(row)}</ul>
      {rest.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer text-sm text-accent">Ver {rest.length} opciones más</summary>
          <ul>{rest.map(row)}</ul>
        </details>
      )}
    </>
  );
}
