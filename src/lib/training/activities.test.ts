import { describe, expect, it } from "vitest";
import { computeActivity, isGymSession, metFromSpeed, netKcal, stepsKcal, walkMinutesToBurn, weekStart } from "./activities";

describe("actividades", () => {
  it("kcal netas descuentan el reposo", () => {
    // Caminata rápida 60 min, 80 kg: (4,3 − 1) × 80 × 1 = 264
    expect(netKcal(4.3, 80, 60)).toBe(264);
  });

  it("MET por velocidad", () => {
    expect(metFromSpeed("walk", 4.8)).toBe(3.5);
    expect(metFromSpeed("walk", 5.2)).toBe(3.9);
    expect(metFromSpeed("run", 10)).toBeCloseTo(10, 0);
    expect(metFromSpeed("walk", 2)).toBe(2.8);
  });

  it("con distancia usa la velocidad; sin distancia, la intensidad", () => {
    // 5 km en 60 min = 5 km/h
    expect(computeActivity({ type: "walk", minutes: 60, distanceKm: 5 }, 80, 180).met).toBeCloseTo(3.7, 1);
    expect(computeActivity({ type: "gym", minutes: 60, intensity: "vigorous" }, 80, 180)).toEqual({ met: 6, minutes: 60, kcal: 400 });
  });

  it("pasos → kcal según altura", () => {
    // 10.000 pasos × 0,747 m = 7,47 km a 4,8 km/h = 93 min → (3,5−1) × 80 × 1,556 ≈ 311
    expect(stepsKcal(10000, 80, 180)).toBe(311);
  });

  it("minutos para compensar", () => {
    // 300 kcal / (3,3 × 80 / 60 = 4,4 kcal/min) = 68 → 70
    expect(walkMinutesToBurn(300, 80)).toBe(70);
  });

  it("sesiones de gimnasio", () => {
    expect(isGymSession("gym")).toBe(true);
    expect(isGymSession("functional")).toBe(true);
    expect(isGymSession("walk")).toBe(false);
    expect(isGymSession("steps")).toBe(false);
  });

  it("weekStart = lunes", () => {
    expect(weekStart("2026-12-04")).toBe("2026-11-30"); // viernes → lunes
    expect(weekStart("2026-11-30")).toBe("2026-11-30");
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // domingo
  });
});
