import { describe, expect, it } from "vitest";
import { addDays } from "./date";
import { dailyWeights, evaluateProgress, type EvaluationInput, trend, type WeighIn } from "./progress";

const settings = { minDays: 14, windowDays: 21, minWeighIns: 4, stepKcal: 150, maxTotalKcal: 500 };

/** Pesajes cada `every` días desde `start`, con un cambio semanal dado. */
function series(start: string, days: number, kgPerWeek: number, from = 80, every = 3): WeighIn[] {
  const out: WeighIn[] = [];
  for (let d = 0; d <= days; d += every) out.push({ day: addDays(start, d), weightKg: Math.round((from + (kgPerWeek / 7) * d) * 10) / 10 });
  return out;
}

const base = (weighIns: WeighIn[], over: Partial<EvaluationInput> = {}): EvaluationInput => ({
  weighIns,
  today: "2026-12-22",
  goalSince: "2026-12-01",
  goal: "cut",
  expected: [-0.6, -0.4],
  currentAdjustKcal: 0,
  settings,
  ...over,
});

describe("trend", () => {
  it("calcula el ritmo semanal", () => {
    expect(trend(series("2026-12-01", 21, -0.5))!.kgPerWeek).toBeCloseTo(-0.5, 1);
  });
  it("dailyWeights deja el último valor del día", () => {
    expect(dailyWeights([{ day: "2026-12-01", weightKg: 80 }, { day: "2026-12-01", weightKg: 79.5 }])).toEqual([{ day: "2026-12-01", weightKg: 79.5 }]);
  });
});

describe("evaluateProgress", () => {
  it("pide más tiempo y pesajes al principio", () => {
    const e = evaluateProgress(base(series("2026-12-15", 7, -0.5), { goalSince: "2026-12-15" }));
    expect(e.status).toBe("not_enough_data");
    expect(e.missingDays).toBe(7);
    expect(e.missingWeighIns).toBe(1);
  });

  it("en ritmo", () => {
    expect(evaluateProgress(base(series("2026-12-01", 21, -0.5))).status).toBe("on_track");
  });

  it("déficit que no baja → baja 150 kcal", () => {
    const e = evaluateProgress(base(series("2026-12-01", 21, -0.1)));
    expect(e).toMatchObject({ status: "too_slow", suggestedAdjustKcal: -150 });
  });

  it("déficit que baja demasiado rápido → sube 150 kcal", () => {
    const e = evaluateProgress(base(series("2026-12-01", 21, -1.2)));
    expect(e).toMatchObject({ status: "too_fast", suggestedAdjustKcal: 150 });
  });

  it("volumen que no sube → sube kcal", () => {
    const e = evaluateProgress(base(series("2026-12-01", 21, 0), { goal: "bulk", expected: [0.2, 0.4] }));
    expect(e).toMatchObject({ status: "too_slow", suggestedAdjustKcal: 150 });
  });

  it("volumen que sube muy rápido → baja kcal", () => {
    const e = evaluateProgress(base(series("2026-12-01", 21, 1), { goal: "bulk", expected: [0.2, 0.4] }));
    expect(e).toMatchObject({ status: "too_fast", suggestedAdjustKcal: -150 });
  });

  it("respeta el tope de ajuste acumulado", () => {
    const e = evaluateProgress(base(series("2026-12-01", 21, -0.1), { currentAdjustKcal: -450 }));
    expect(e.suggestedAdjustKcal).toBe(-50);
  });

  it("si come más que la meta, no baja kcal: avisa", () => {
    const e = evaluateProgress(base(series("2026-12-01", 21, -0.1), { intake: { loggedDays: 15, avgKcal: 2500, targetKcal: 2170 } }));
    expect(e).toMatchObject({ status: "eating_over", suggestedAdjustKcal: 0 });
  });

  it("solo usa pesajes del objetivo actual", () => {
    // Antes del 1/12 subía; desde el 1/12 baja en ritmo.
    const old = series("2026-11-01", 28, 1, 76);
    const e = evaluateProgress(base([...old, ...series("2026-12-01", 21, -0.5)]));
    expect(e.status).toBe("on_track");
  });
});
