import { notFound } from "next/navigation";
import { getFood } from "@/server/foods";
import { FoodForm } from "../food-form";

export default async function EditFoodPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = Number.isInteger(Number(id)) ? await getFood(Number(id)) : null;
  if (!f) notFound();

  const s = (n: number | null) => (n == null ? "" : String(n));
  const on = (b: boolean) => (b ? "on" : "");
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-semibold">Editar alimento</h1>
      <FoodForm
        initial={{
          id: String(f.id),
          name: f.name,
          group: f.group,
          kcal: s(f.kcal),
          proteinG: s(f.proteinG),
          carbsG: s(f.carbsG),
          fatG: s(f.fatG),
          unitName: f.unitName ?? "",
          unitG: s(f.unitG),
          maxPortionG: s(f.maxPortionG),
          forMain: on(f.forMain),
          forSnack: on(f.forSnack),
          active: on(f.active),
          sortOrder: String(f.sortOrder),
          source: f.source ?? "",
        }}
      />
    </div>
  );
}
