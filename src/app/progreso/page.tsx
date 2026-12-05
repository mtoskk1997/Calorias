import Link from "next/link";
import { redirect } from "next/navigation";
import type { Goal } from "@/lib/nutrition/config";
import type { Evaluation } from "@/lib/progress";
import { dayLabel } from "@/lib/date";
import { getBalance, getProgress } from "@/server/progress";
import type { Balance } from "@/lib/balance";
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
  const balance = await getBalance(user.id, p);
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

      <BalanceSection balance={balance} today={today} targetKcal={p.targetKcal} />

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

const int = (n: number) => Math.round(n).toLocaleString("es-AR");
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${int(Math.abs(n))}`;

function BalanceSection({ balance: b, today, targetKcal }: { balance: Balance; today: string; targetKcal: number }) {
  return (
    <section className="card space-y-3" aria-labelledby="balance">
      <h2 id="balance" className="text-lg font-semibold">Balance de los últimos 7 días</h2>
      {b.loggedDays === 0 ? (
        <p className="text-muted">
          Todavía no hay días completos con comidas registradas. Cargá lo que comés en Hoy para ver tu balance real.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-sm text-muted">Promedio comido</p>
            <p className="tabular-nums">
              <span className="text-lg font-medium">{int(b.avgEatenKcal!)}</span>
              <span className="text-sm text-muted"> kcal/día</span>
            </p>
            <p className="hint">Meta: {int(targetKcal)} ({signed(b.avgDiffKcal!)})</p>
          </div>
          <div>
            <p className="text-sm text-muted">{b.avgDeficitKcal! >= 0 ? "Déficit estimado" : "Superávit estimado"}</p>
            <p className="tabular-nums">
              <span className="text-lg font-medium">{int(Math.abs(b.avgDeficitKcal!))}</span>
              <span className="text-sm text-muted"> kcal/día</span>
            </p>
            {b.estimatedKgPerWeek != null && (
              <p className="hint">
                ≈ {b.estimatedKgPerWeek === 0 ? "mantener el peso" : `${b.estimatedKgPerWeek < 0 ? "bajar" : "subir"} ${Math.abs(b.estimatedKgPerWeek).toLocaleString("es-AR")} kg por semana`}
              </p>
            )}
          </div>
          <div>
            <p className="text-sm text-muted">Actividad</p>
            <p className="tabular-nums">
              <span className="text-lg font-medium">{int(b.burnedKcal)}</span>
              <span className="text-sm text-muted"> kcal · {b.gymDays} {b.gymDays === 1 ? "entrenamiento" : "entrenamientos"}</span>
            </p>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <caption className="sr-only">Comido y actividad por día</caption>
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th scope="col" className="py-2 font-normal">Día</th>
              <th scope="col" className="py-2 text-right font-normal">Comido</th>
              <th scope="col" className="py-2 text-right font-normal">vs. meta</th>
              <th scope="col" className="py-2 text-right font-normal">Actividad</th>
            </tr>
          </thead>
          <tbody>
            {[...b.days].reverse().map((d) => (
              <tr key={d.day} className="border-b border-border last:border-0">
                <th scope="row" className="py-2 text-left font-normal first-letter:uppercase">
                  <Link href={`/hoy?fecha=${d.day}`} className="hover:underline">{dayLabel(d.day, today)}</Link>
                  {d.isToday && <span className="text-muted"> (en curso)</span>}
                </th>
                <td className="py-2 text-right">{d.eatenKcal == null ? <span className="text-muted">sin registro</span> : int(d.eatenKcal)}</td>
                <td className={`py-2 text-right ${d.diffKcal != null && d.diffKcal > targetKcal * 0.1 ? "text-danger" : ""}`}>
                  {d.diffKcal == null ? "—" : signed(d.diffKcal)}
                </td>
                <td className="py-2 text-right">
                  {d.burnedKcal > 0 ? `${int(d.burnedKcal)} kcal` : "—"}
                  {d.gym && <span className="text-accent"> · entrenó</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">
        El déficit se calcula contra tu mantenimiento, que ya incluye la actividad prevista. Si un día no registraste todo lo
        que comiste, el déficit va a parecer mayor que el real: la referencia final es la tendencia del peso.
      </p>
    </section>
  );
}
