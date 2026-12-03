import { expect, it } from "vitest";
import { caloriesFromMet, MET } from "./met";

it("caminata moderada 60 min, 80 kg ≈ 280 kcal", () => {
  expect(caloriesFromMet(MET.walking_moderate, 80, 60)).toBeCloseTo(280);
});
