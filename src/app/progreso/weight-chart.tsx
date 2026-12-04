import type { Trend, WeighIn } from "@/lib/progress";

const W = 420;
const H = 230;
const PAD = { top: 12, right: 74, bottom: 26, left: 34 };

const dayNum = (d: string) => Date.parse(`${d}T12:00:00Z`) / 86_400_000;
const fmtKg = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });
const fmtDay = (d: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

/**
 * Peso en el tiempo: puntos (pesajes), recta de tendencia y banda del ritmo esperado
 * desde el inicio del objetivo. Una sola serie: los otros trazos van rotulados directamente.
 */
export function WeightChart({
  points,
  trend,
  expected,
  goalSince,
}: {
  points: WeighIn[];
  trend: Trend | null;
  /** kg por semana [mín, máx]. */
  expected: [number, number];
  goalSince: string;
}) {
  if (points.length === 0) return null;
  const x0 = dayNum(points[0].day);
  const x1 = Math.max(dayNum(points[points.length - 1].day), x0 + 7);

  // Banda esperada: desde el primer pesaje del objetivo actual.
  const startPoint = points.find((p) => p.day >= goalSince) ?? points[0];
  const sx = dayNum(startPoint.day);
  const band = [
    { x: sx, lo: startPoint.weightKg, hi: startPoint.weightKg },
    { x: x1, lo: startPoint.weightKg + (expected[0] * (x1 - sx)) / 7, hi: startPoint.weightKg + (expected[1] * (x1 - sx)) / 7 },
  ];

  const ys = [...points.map((p) => p.weightKg), band[1].lo, band[1].hi];
  let yMin = Math.floor(Math.min(...ys) - 0.5);
  let yMax = Math.ceil(Math.max(...ys) + 0.5);
  if (yMax - yMin < 3) {
    yMin -= 1;
    yMax += 1;
  }

  const sxScale = (x: number) => PAD.left + ((x - x0) / (x1 - x0)) * (W - PAD.left - PAD.right);
  const syScale = (y: number) => PAD.top + ((yMax - y) / (yMax - yMin)) * (H - PAD.top - PAD.bottom);
  const step = yMax - yMin > 8 ? 2 : 1;
  const ticks: number[] = [];
  for (let t = yMin; t <= yMax; t += step) ticks.push(t);

  const bandPath = `M${sxScale(band[0].x)},${syScale(band[0].hi)} L${sxScale(band[1].x)},${syScale(band[1].hi)} L${sxScale(band[1].x)},${syScale(band[1].lo)} L${sxScale(band[0].x)},${syScale(band[0].lo)} Z`;
  const linePath = points.map((p, i) => `${i ? "L" : "M"}${sxScale(dayNum(p.day))},${syScale(p.weightKg)}`).join(" ");
  const bandMidY = syScale((band[1].lo + band[1].hi) / 2);

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-[560px]" role="img" aria-label="Evolución de tu peso">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={syScale(t)} y2={syScale(t)} className="stroke-border" strokeWidth={1} />
            <text x={PAD.left - 6} y={syScale(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[12px]">{t}</text>
          </g>
        ))}
        <path d={bandPath} className="fill-accent/15" />
        <text x={sxScale(band[1].x) + 6} y={bandMidY} dy="0.32em" className="fill-muted text-[12px]">Esperado</text>

        {trend && (
          <>
            <line
              x1={sxScale(dayNum(trend.start.day))}
              y1={syScale(trend.start.weightKg)}
              x2={sxScale(dayNum(trend.end.day))}
              y2={syScale(trend.end.weightKg)}
              className="stroke-foreground"
              strokeWidth={2}
              strokeDasharray="5 4"
            />
            <text
              x={sxScale(dayNum(trend.end.day)) + 6}
              y={Math.abs(syScale(trend.end.weightKg) - bandMidY) < 14 ? syScale(trend.end.weightKg) + 14 : syScale(trend.end.weightKg)}
              dy="0.32em"
              className="fill-foreground text-[12px]"
            >
              Tendencia
            </text>
          </>
        )}

        <path d={linePath} fill="none" className="stroke-accent" strokeWidth={2} strokeLinejoin="round" />
        {points.map((p) => (
          <g key={p.day}>
            <circle cx={sxScale(dayNum(p.day))} cy={syScale(p.weightKg)} r={4} className="fill-accent stroke-surface" strokeWidth={2} />
            {/* Área de toque mayor que el punto, con tooltip nativo. */}
            <circle cx={sxScale(dayNum(p.day))} cy={syScale(p.weightKg)} r={12} fill="transparent">
              <title>{`${fmtDay(p.day)}: ${fmtKg(p.weightKg)} kg`}</title>
            </circle>
          </g>
        ))}

        <text x={PAD.left} y={H - 6} className="fill-muted text-[12px]">{fmtDay(points[0].day)}</text>
        <text x={W - PAD.right} y={H - 6} textAnchor="end" className="fill-muted text-[12px]">
          {fmtDay(points[points.length - 1].day)}
        </text>
      </svg>
      <figcaption className="sr-only">
        Peso en kg por fecha, con la tendencia y el rango esperado según tu objetivo. Los valores están en la tabla.
      </figcaption>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm text-accent">Ver los pesajes en una tabla</summary>
        <table className="mt-2 w-full text-sm tabular-nums">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 font-normal">Fecha</th>
              <th className="py-1 text-right font-normal">Peso</th>
            </tr>
          </thead>
          <tbody>
            {[...points].reverse().map((p) => (
              <tr key={p.day} className="border-t border-border">
                <td className="py-1">{fmtDay(p.day)}</td>
                <td className="py-1 text-right">{fmtKg(p.weightKg)} kg</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
