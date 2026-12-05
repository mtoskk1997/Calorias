import { describe, expect, it } from "vitest";
import { foodListText, photoAnalysisSchema, reconcilePhotoItems } from "./photo";

const foods = [
  { id: 1, name: "Pechuga de pollo cocida", group: "protein", unitName: null, unitG: null },
  { id: 2, name: "Arroz blanco cocido", group: "carb", unitName: null, unitG: null },
  { id: 3, name: "Huevo", group: "protein", unitName: "unidad", unitG: 50 },
];

describe("foodListText", () => {
  it("lista id, nombre y unidad", () => {
    expect(foodListText(foods)).toBe("1: Pechuga de pollo cocida\n2: Arroz blanco cocido\n3: Huevo (1 unidad ≈ 50 g)");
  });
});

describe("reconcilePhotoItems", () => {
  it("asocia ids válidos y redondea a 5 g", () => {
    const r = reconcilePhotoItems(
      { items: [{ foodId: 1, seen: "pollo grillado", grams: 152, confidence: "alta" }], notes: "" },
      foods,
    );
    expect(r).toEqual([{ foodId: 1, foodName: "Pechuga de pollo cocida", seen: "pollo grillado", grams: 150, confidence: "alta" }]);
  });

  it("deja sin alimento los ids que no existen", () => {
    const r = reconcilePhotoItems(
      { items: [{ foodId: 99, seen: "salsa", grams: 30, confidence: "baja" }, { foodId: 0, seen: "pan", grams: 40, confidence: "media" }], notes: "" },
      foods,
    );
    expect(r.map((i) => i.foodId)).toEqual([null, null]);
  });

  it("une repetidos, se queda con la confianza más baja y acota los gramos", () => {
    const r = reconcilePhotoItems(
      {
        items: [
          { foodId: 2, seen: "arroz", grams: 100, confidence: "alta" },
          { foodId: 2, seen: "más arroz", grams: 80, confidence: "media" },
          { foodId: 1, seen: "pollo", grams: 5000, confidence: "alta" },
          { foodId: 1, seen: "nada", grams: 0, confidence: "alta" },
        ],
        notes: "",
      },
      foods,
    );
    expect(r).toEqual([
      { foodId: 2, foodName: "Arroz blanco cocido", seen: "arroz; más arroz", grams: 180, confidence: "media" },
      { foodId: 1, foodName: "Pechuga de pollo cocida", seen: "pollo", grams: 1500, confidence: "alta" },
    ]);
  });

  it("el esquema valida la salida esperada", () => {
    expect(photoAnalysisSchema.safeParse({ items: [], notes: "No es comida" }).success).toBe(true);
    expect(photoAnalysisSchema.safeParse({ items: [{ foodId: 1, grams: 10 }], notes: "" }).success).toBe(false);
  });
});
