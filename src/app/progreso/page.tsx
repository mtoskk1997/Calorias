import { redirect } from "next/navigation";
import type { Goal } from "@/lib/nutrition/config";
import type { Evaluation } from "@/lib/progress";
import { getProgress } from "@/server/progress";
import { requireUser } from "@/server/session";
import { applyAdjustment, recalculateWithCurrentWeight, resetAdjustment } from "./actions";
import { WeighInForm } from "./weigh-in-form";
import { WeightChart } from "./weight-chart";

const fmt = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 });
const CHART_DAYS = 90;

/** "bajando 0,4 kg" / "subiendo 0,2 kg" / "estable". */
function rateText(kgPerWeek: number) {
  if (Math.abs(kgPerWeek) < 0.05) return "manteniendo el peso";
  return `${kgPerWeek < 0 ? "bajando" : "subiendo"} ${fmt(Math.abs(kgPerWeek))} kg por semana`;
}

function expectedText([lo, hi]: [number, number]) {
  if (lo === 0 && hi === 0) return "mantener el peso";
  if (hi <= 0) return `bajar entre ${fmt(Math.abs(hi))} y ${fmt(Math.abs(lo))} kg por semana`;
  if (lo >= 0) return `subir entre ${fmt(lo)} y ${fmt(hi)} kg por semana`;
  return `entre bajar ${fmt(Math.abs(lo))} y subir ${fmt(hi)} kg por semana`;
}

function message(e: Evaluation, goal: Goal, expected: [number, number]) {
  const rate = e.trend ? rateText(e.trend.kgPerWeek) : "";
  switch (e.status) {
    case "not_enough_data": {
      const parts = [];
      if (e.missingDays > 0) parts.push(`${e.missingDays} ${e.missingDays === 1 ? "día" : "días"} más con este objetivo`);
      if (e.missingWeighIns > 0) parts.push(`${e.missingWeighIns} ${e.missingWeighIns === 1 ? "pesaje" : "pesajes"} más`);
      return {
        title: "Todavía es pronto para evaluar",
        body: `Hacen falta ${parts.join(" y ") || "más pesajes repartidos en al menos una semana"}. El peso varía 1–2 kg de un día a otro por agua y comida: por eso miramos la tendencia, no un pesaje suelto.`,
      };
    }
    case "on_track":
      return { title: "Vas bien", body: `Estás ${rate}. Lo esperado es ${expectedText(expected)}. Seguí así.` };
    case "eating_over":
      return {
        title: "El plan no es el problema",
        body: `Estás ${rate}, menos de lo esperado (${expectedText(expected)}). Pero en los días que registraste comiste más que tu meta. Antes de bajarla, probá cumplirla un par de semanas.`,
      };
    case "too_slow":
      return {
        title: goal === "bulk" ? "Estás subiendo menos de lo esperado" : "Estás avanzando más lento de lo esperado",
        body: `Estás ${rate}. Lo esperado es ${expectedText(expected)}.`,
      };
    case "too_fast":
      return {
        title: goal === "bulk" ? "Estás subiendo más rápido de lo recomendable" : "Estás bajando más rápido de lo recomendable",
        body:
          goal === "bulk"
            ? `Estás ${rate}. Lo esperado es ${expectedText(expected)}: más rápido suele ser más grasa que músculo.`
            : `Estás ${rate}. Lo esperado es ${expectedText(expected)}: bajar más rápido aumenta el riesgo de perder músculo.`,
      };
  }
}

export default async function ProgresoPage() {
  const user = await requireUser();
  const progress = await getProgress(user.id);
  if (!progress) redirect("/perfil");
  const { plan, weighIns, today, goalSince, evaluation: e, intake } = progress;
  const p = plan.detail;
  const msg = message(e, p.goal, p.expectedWeeklyChangeKg);
  const newTarget = p.targetKcal + e.suggestedAdjustKcal;
  const latest = weighIns.at(-1);
  const weightDrift = latest ? Math.abs(latest.weightKg - plan.weightKg) : 0;
  const chartFrom = new Date(Date.parse(`${today}T12:00:00Z`) - CHART_DAYS * 86_400_000).toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Progreso</h1>

      <section className="card space-y-3" aria-live="polite">
        <h2 className="text-lg font-semibold">{msg.title}</h2>
        <p className="text-muted">{msg.body}</p>

        {e.suggestedAdjustKcal !== 0 && (
          <div className="rounded-md bg-background p-3">
            <p>
              Te proponemos {e.suggestedAdjustKcal < 0 ? "bajar" : "subir"} tu meta{" "}
              {Math.abs(e.suggestedAdjustKcal)} kcal por día: de {p.targetKcal.toLocaleString("es-AR")} a{" "}
              {newTarget.toLocaleString("es-AR")} kcal.
            </p>
            <form action={applyAdjustment} className="mt-3">
              <button type="submit" className="btn">Aplicar ajuste</button>
            </form>
          </div>
        )}
        {(e.status === "too_slow" || e.status === "too_fast") && e.suggestedAdjustKcal === 0 && (
          <p className="text-sm text-warning-fg">
            Ya llegaste al ajuste máximo. Si seguís sin avanzar, conviene consultar con un profesional.
          </p>
        )}
        {intake.loggedDays > 0 && (
          <p className="text-sm text-muted">
            Registraste comidas {intake.loggedDays} {intake.loggedDays === 1 ? "día" : "días"} en este período, con un
            promedio de {intake.avgKcal.toLocaleString("es-AR")} kcal (tu meta es {p.targetKcal.toLocaleString("es-AR")}).
          </p>
        )}
        {plan.saved.adjustKcal !== 0 && (
          <form action={resetAdjustment} className="flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>
              Ajuste aplicado: {plan.saved.adjustKcal > 0 ? "+" : ""}
              {plan.saved.adjustKcal} kcal por día.
            </span>
            <button type="submit" className="underline">Quitar ajuste</button>
          </form>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-semibold">Cargar peso</h2>
        <p className="hint">
          Pesate 2 o 3 veces por semana, a la mañana, en ayunas y después de ir al baño, siempre en la misma balanza.
        </p>
        <WeighInForm today={today} />
        {weightDrift >= 2 && (
          <form action={recalculateWithCurrentWeight} className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
            <p className="mr-auto text-sm">
              Tu plan está calculado con {plan.weightKg.toLocaleString("es-AR")} kg y ahora pesás{" "}
              {latest!.weightKg.toLocaleString("es-AR")} kg.
            </p>
            <button type="submit" className="btn-secondary">Recalcular con mi peso actual</button>
          </form>
        )}
      </section>

      {weighIns.length > 0 && (
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Tu peso</h2>
          <WeightChart
            points={weighIns.filter((w) => w.day >= chartFrom)}
            trend={e.trend}
            expected={p.expectedWeeklyChangeKg}
            goalSince={goalSince}
          />
        </section>
      )}
    </div>
  );
}
