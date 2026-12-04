import { describe, expect, it } from "vitest";
import { DEFAULT_NUTRITION_CONFIG, nutritionConfigSchema } from "./config";
import { configToForm, formToConfig } from "./config-form";

describe("config-form", () => {
  it("ida y vuelta conserva la configuración", () => {
    const f = configToForm(DEFAULT_NUTRITION_CONFIG);
    const back = nutritionConfigSchema.parse(formToConfig((k) => f[k]));
    expect(back).toEqual(DEFAULT_NUTRITION_CONFIG);
  });

  it("acepta coma decimal", () => {
    const f: Record<string, string> = { ...configToForm(DEFAULT_NUTRITION_CONFIG), "protein.gPerKgLeanDeficit": "2,4" };
    const back = nutritionConfigSchema.parse(formToConfig((k) => f[k]));
    expect(back.protein.gPerKgLeanDeficit).toBe(2.4);
  });

  it("ignora filas de comidas vacías y valida la suma", () => {
    const f: Record<string, string> = { ...configToForm(DEFAULT_NUTRITION_CONFIG) };
    f["meals.3.name"] = "";
    f["meals.3.pct"] = "";
    expect(nutritionConfigSchema.safeParse(formToConfig((k) => f[k])).success).toBe(false); // suma 70
    f["meals.1.pct"] = "60";
    const ok = nutritionConfigSchema.parse(formToConfig((k) => f[k]));
    expect(ok.meals).toHaveLength(3);
  });

  it("un campo vacío no pasa la validación", () => {
    const f: Record<string, string> = { ...configToForm(DEFAULT_NUTRITION_CONFIG), "fat.gPerKgBody": "" };
    expect(nutritionConfigSchema.safeParse(formToConfig((k) => f[k])).success).toBe(false);
  });
});
