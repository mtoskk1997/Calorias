import { FoodForm } from "../food-form";

export default function NewFoodPage() {
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-semibold">Agregar alimento</h1>
      <FoodForm initial={{ group: "protein", forMain: "on", forSnack: "on", active: "on", sortOrder: "100" }} />
    </div>
  );
}
