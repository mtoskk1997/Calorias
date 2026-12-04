import Link from "next/link";
import { redirect } from "next/navigation";
import { GOAL_LABELS, GOALS } from "@/lib/nutrition/config";
import { describeWeeklyChange } from "@/lib/nutrition/plan";
import { listActiveFoods } from "@/server/foods";
import { getPlanDetail } from "@/server/profile";
import { requireUser } from "@/server/session";
import { changeGoal, recalculate } from "./actions";
import { Meals } from "./meals";

const fmt = (n: number) => n.toLocaleString("es-AR");

export default async function PlanPage() {
  const user = await requireUser();
  const [data, foods] = await Promise.all([getPlanDetail(user.id), listActiveFoods()]);
  if (!data) redirect("/perfil");
  const { detail: p, weightKg, configOutdated, config } = data;

  const diff = p.targetKcal - p.maintenanceKcal;
  const macros = [
    { name: "Proteína", g: p.proteinG, kcal: p.proteinG * 4 },
    { name: "Carbohidratos", g: p.carbsG, kcal: p.carbsG * 4 },
    { name: "Grasas", g: p.fatG, kcal: p.fatG * 9 },
  ];

  return (
    <div className="space-y-6">
      {configOutdated && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-warning-bg p-4 text-warning-fg">
          <p className="mr-auto">Se actualizaron los criterios de cálculo. Tu plan usa los anteriores.</p>
          <form action={recalculate}>
            <button type="submit" className="btn">Recalcular mi plan</button>
          </form>
        </div>
      )}

      <section>
        <p className="text-sm text-muted">Tu objetivo</p>
        <h1 className="text-3xl font-semibold">{GOAL_LABELS[p.goal]}</h1>
        {p.goal !== p.recommendedGoal && (
          <p className="mt-1 text-sm text-muted">Recomendado para vos: {GOAL_LABELS[p.recommendedGoal]}</p>
        )}
        {p.warning && <p className="mt-3 rounded-lg bg-warning-bg p-3 text-warning-fg">{p.warning}</p>}
      </section>

      <section className="card">
        <p className="text-sm text-muted">Calorías por día</p>
        <p className="text-4xl font-semibold tabular-nums">{fmt(p.targetKcal)} kcal</p>
        <p className="mt-1 text-muted">
          Tu mantenimiento es {fmt(p.maintenanceKcal)} kcal:{" "}
          {diff === 0
            ? "comés lo mismo que gastás."
            : diff < 0
              ? `${fmt(-diff)} kcal de déficit por día.`
              : `${fmt(diff)} kcal de superávit por día.`}
        </p>
        {p.hitCalorieFloor && (
          <p className="mt-2 text-sm text-warning-fg">
            Subimos el objetivo al mínimo seguro. Para bajar más rápido conviene sumar actividad, no comer menos.
          </p>
        )}

        <div className="mt-5 grid grid-cols-3 gap-3">
          {macros.map((m) => (
            <div key={m.name} className="rounded-md border border-border p-3">
              <p className="text-sm text-muted">{m.name}</p>
              <p className="text-2xl font-semibold tabular-nums">{fmt(m.g)} g</p>
              <p className="text-sm text-muted tabular-nums">{fmt(m.kcal)} kcal</p>
            </div>
          ))}
        </div>
      </section>

      <Meals
        daily={{ kcal: p.targetKcal, proteinG: p.proteinG, carbsG: p.carbsG, fatG: p.fatG }}
        foods={foods}
        config={config}
      />

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card">
          <h2 className="mb-2 font-semibold">Movimiento</h2>
          <ul className="space-y-1 text-muted">
            <li>
              {p.activity.steps
                ? `Caminar ${fmt(p.activity.steps[0])}–${fmt(p.activity.steps[1])} pasos por día`
                : "Caminata libre, sin meta de pasos"}
            </li>
            <li>
              Gimnasio{" "}
              {p.activity.gymDays[0] === p.activity.gymDays[1]
                ? p.activity.gymDays[0]
                : `${p.activity.gymDays[0]}–${p.activity.gymDays[1]}`}{" "}
              días por semana
            </li>
          </ul>
        </div>
        <div className="card">
          <h2 className="mb-2 font-semibold">Qué esperar</h2>
          <p className="text-muted">
            {describeWeeklyChange(p.expectedWeeklyChangeKg)}{" "}
            Si después de 2–3 semanas no se cumple, ajustamos el plan con tu peso real.
          </p>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Tus datos</h2>
        <dl className="grid grid-cols-2 gap-y-2 sm:grid-cols-4">
          <Stat label="Peso" value={`${fmt(weightKg)} kg`} />
          <Stat label="Grasa" value={`${fmt(p.bodyFatPct)} %${p.bodyFatEstimated ? " (estimado)" : ""}`} />
          <Stat label="Masa magra" value={`${fmt(p.leanMassKg)} kg`} />
          <Stat label="Metabolismo basal" value={`${fmt(p.bmr)} kcal`} />
        </dl>
        {p.bodyFatEstimated && (
          <p className="hint mt-3">
            El % de grasa está estimado por tu peso y altura, y puede errar en 4–5 puntos. Si lo medís,{" "}
            <Link href="/perfil" className="underline">cargalo en tus datos</Link> para un plan más preciso.
          </p>
        )}
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Cambiar objetivo</h2>
        <form action={changeGoal} className="flex flex-wrap gap-3">
          <label htmlFor="goal" className="sr-only">Objetivo</label>
          <select id="goal" name="goal" defaultValue={p.goal} className="input max-w-xs">
            {GOALS.map((g) => (
              <option key={g} value={g}>
                {GOAL_LABELS[g]}
                {g === p.recommendedGoal ? " (recomendado)" : ""}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-secondary">Cambiar objetivo</button>
        </form>
      </section>

      <p className="text-sm text-muted">
        Estos cálculos son estimaciones y no reemplazan la consulta con un profesional de la salud. Si
        tenés alguna condición médica, consultá antes de cambiar tu alimentación o tu actividad.
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}
