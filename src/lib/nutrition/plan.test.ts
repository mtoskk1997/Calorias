import { describe, expect, it } from "vitest";
import { DEFAULT_NUTRITION_CONFIG as cfg, nutritionConfigSchema } from "./config";
import {
  ageFromBirthDate,
  buildPlan,
  describeWeeklyChange,
  estimateBodyFatPct,
  goalWarning,
  recommendGoal,
} from "./plan";

const hombre = { sex: "male" as const, age: 30, weightKg: 80, heightCm: 180, activity: "moderate" as const };

describe("recommendGoal", () => {
  it.each([
    ["male", 10, "bulk"],
    ["male", 12, "recomp"],
    ["male", 17.9, "recomp"],
    ["male", 18, "cut"],
    ["male", 25, "aggressive_cut"],
    ["female", 19, "bulk"],
    ["female", 22, "recomp"],
    ["female", 30, "cut"],
    ["female", 35, "aggressive_cut"],
  ] as const)("%s con %d %% → %s", (sex, bf, goal) => {
    expect(recommendGoal(sex, bf, cfg)).toBe(goal);
  });
});

describe("buildPlan", () => {
  it("déficit moderado: 80 kg, 20 % de grasa", () => {
    const p = buildPlan({ ...hombre, bodyFatPct: 20 }, cfg);
    // BMR Katch-McArdle = 370 + 21.6 × 64 = 1752.4; mantenimiento × 1.55 = 2716.2
    expect(p.bmr).toBe(1752);
    expect(p.maintenanceKcal).toBe(2720);
    expect(p.goal).toBe("cut");
    expect(p.targetKcal).toBe(2170); // 2716.2 × 0.8 = 2173 → 2170
    expect(p.proteinG).toBe(166); // 64 × 2.6
    expect(p.fatG).toBe(64); // máx(80 × 0.8, 2170 × 20 % / 9 = 48.2)
    expect(p.carbsG).toBe(Math.round((2170 - 166 * 4 - 64 * 9) / 4));
    expect(p.expectedWeeklyChangeKg).toEqual([-0.6, -0.4]);
    expect(p.warning).toBeNull();
    expect(p.hitCalorieFloor).toBe(false);
  });

  it("volumen usa la proteína de superávit", () => {
    const p = buildPlan({ ...hombre, bodyFatPct: 10 }, cfg);
    expect(p.goal).toBe("bulk");
    expect(p.proteinG).toBe(Math.round(72 * 2.3));
    expect(p.targetKcal).toBeGreaterThan(p.maintenanceKcal);
  });

  it("respeta el objetivo elegido y avisa", () => {
    const p = buildPlan({ ...hombre, bodyFatPct: 24, goal: "bulk" }, cfg);
    expect(p.recommendedGoal).toBe("cut");
    expect(p.goal).toBe("bulk");
    expect(p.warning).toMatch(/volumen/);
  });

  it("nunca baja del mínimo seguro", () => {
    const p = buildPlan(
      { sex: "female", age: 60, weightKg: 48, heightCm: 150, bodyFatPct: 34, activity: "sedentary" },
      cfg,
    );
    expect(p.hitCalorieFloor).toBe(true);
    expect(p.targetKcal).toBeGreaterThanOrEqual(1200);
    expect(p.targetKcal).toBeGreaterThanOrEqual(p.bmr);
  });

  it("estima el % de grasa si falta", () => {
    const p = buildPlan(hombre, cfg);
    expect(p.bodyFatEstimated).toBe(true);
    expect(p.bodyFatPct).toBeCloseTo(estimateBodyFatPct(hombre), 1);
  });

  it("las calorías de los macros cierran con el objetivo", () => {
    const p = buildPlan({ ...hombre, bodyFatPct: 15 }, cfg);
    const kcal = p.proteinG * 4 + p.fatG * 9 + p.carbsG * 4;
    expect(Math.abs(kcal - p.targetKcal)).toBeLessThanOrEqual(10);
  });
});

describe("goalWarning", () => {
  it("avisa un déficit más fuerte que el recomendado", () => {
    expect(goalWarning("aggressive_cut", "recomp", 15)).toMatch(/perder músculo/);
  });
  it("sin aviso si coincide", () => {
    expect(goalWarning("cut", "cut", 20)).toBeNull();
  });
});

describe("config", () => {
  it("los valores por defecto son válidos", () => {
    expect(nutritionConfigSchema.safeParse(cfg).success).toBe(true);
  });
  it("rechaza cortes no crecientes", () => {
    const bad = structuredClone(cfg);
    bad.goalThresholds.male.recompBelow = 30;
    expect(nutritionConfigSchema.safeParse(bad).success).toBe(false);
  });
  it("rechaza un volumen con déficit", () => {
    const bad = structuredClone(cfg);
    bad.calorieAdjustmentPct.bulk = -5;
    expect(nutritionConfigSchema.safeParse(bad).success).toBe(false);
  });
});

it("ageFromBirthDate", () => {
  expect(ageFromBirthDate(new Date(1995, 5, 15), new Date(2026, 5, 14))).toBe(30);
  expect(ageFromBirthDate(new Date(1995, 5, 15), new Date(2026, 5, 15))).toBe(31);
});

describe("describeWeeklyChange", () => {
  it.each([
    [[-0.6, -0.4], "Bajar entre 0,4 y 0,6 kg por semana."],
    [[-0.2, 0], "Peso estable o bajando hasta 0,2 kg por semana."],
    [[0.2, 0.4], "Subir entre 0,2 y 0,4 kg por semana."],
    [[0, 0], "Peso estable."],
    [[-0.1, 0.1], "Entre bajar 0,1 y subir 0,1 kg por semana."],
  ] as const)("%j", (range, text) => {
    expect(describeWeeklyChange([range[0], range[1]])).toBe(text);
  });
});
