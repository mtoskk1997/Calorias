import { describe, expect, it } from "vitest";
import { bmr, bmrKatchMcArdle, bmrMifflinStJeor, leanMassKg, tdee } from "./energy";

describe("energy", () => {
  it("calcula masa magra", () => {
    expect(leanMassKg(80, 20)).toBeCloseTo(64);
  });

  it("Katch-McArdle", () => {
    expect(bmrKatchMcArdle(80, 20)).toBeCloseTo(370 + 21.6 * 64);
  });

  it("Mifflin-St Jeor por sexo", () => {
    const base = { age: 30, weightKg: 70, heightCm: 175 };
    expect(bmrMifflinStJeor({ ...base, sex: "male" })).toBeCloseTo(1648.75);
    expect(bmrMifflinStJeor({ ...base, sex: "female" })).toBeCloseTo(1482.75);
  });

  it("usa Katch-McArdle si hay % de grasa", () => {
    const d = { sex: "male" as const, age: 30, weightKg: 80, heightCm: 180, bodyFatPct: 20 };
    expect(bmr(d)).toBeCloseTo(bmrKatchMcArdle(80, 20));
    expect(tdee(d, "moderate")).toBeCloseTo(bmrKatchMcArdle(80, 20) * 1.55);
  });
});
