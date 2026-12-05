import { describe, expect, it } from "vitest";
import { computeBalance } from "./balance";

const base = {
  to: "2026-12-07",
  days: 7,
  today: "2026-12-07",
  targetKcal: 2000,
  maintenanceKcal: 2500,
};

describe("computeBalance", () => {
  it("arma los 7 días en orden, con null donde no hay registro", () => {
    const b = computeBalance({ ...base, intake: [{ day: "2026-12-03", kcal: 2100 }], activity: [] });
    expect(b.days.map((d) => d.day)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
    ]);
    expect(b.days[2]).toMatchObject({ eatenKcal: 2100, diffKcal: 100 });
    expect(b.days[0].eatenKcal).toBeNull();
    expect(b.days[6].isToday).toBe(true);
  });

  it("no cuenta hoy en los promedios", () => {
    const b = computeBalance({
      ...base,
      intake: [
        { day: "2026-12-06", kcal: 1800 },
        { day: "2026-12-07", kcal: 500 },
      ],
      activity: [],
    });
    expect(b.loggedDays).toBe(1);
    expect(b.avgEatenKcal).toBe(1800);
    expect(b.avgDiffKcal).toBe(-200);
    expect(b.avgDeficitKcal).toBe(700);
  });

  it("estima el cambio de peso solo con 3 días o más", () => {
    const two = computeBalance({
      ...base,
      intake: [
        { day: "2026-12-05", kcal: 2000 },
        { day: "2026-12-06", kcal: 2000 },
      ],
      activity: [],
    });
    expect(two.estimatedKgPerWeek).toBeNull();

    const three = computeBalance({
      ...base,
      intake: ["2026-12-04", "2026-12-05", "2026-12-06"].map((day) => ({ day, kcal: 1400 })),
      activity: [],
    });
    // 1100 kcal de déficit diario × 7 / 7700 = 1 kg por semana
    expect(three.estimatedKgPerWeek).toBe(-1);
  });

  it("suma varias filas del mismo día y la actividad", () => {
    const b = computeBalance({
      ...base,
      intake: [
        { day: "2026-12-06", kcal: 1000 },
        { day: "2026-12-06", kcal: 900 },
      ],
      activity: [
        { day: "2026-12-06", kcal: 200, gym: true },
        { day: "2026-12-06", kcal: 100, gym: false },
        { day: "2026-12-02", kcal: 300, gym: true },
        { day: "2026-11-20", kcal: 999, gym: true }, // fuera del período
      ],
    });
    expect(b.days[5]).toMatchObject({ eatenKcal: 1900, burnedKcal: 300, gym: true });
    expect(b.burnedKcal).toBe(600);
    expect(b.gymDays).toBe(2);
  });
});
