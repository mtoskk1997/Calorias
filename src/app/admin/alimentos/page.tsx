import Link from "next/link";
import { FOOD_GROUP_LABELS, FOOD_GROUPS } from "@/lib/nutrition/exchanges";
import { kcalMismatchPct } from "@/lib/nutrition/food-schema";
import { listAllFoods } from "@/server/foods";
import { toggleFoodActive } from "./actions";

const fmt = (n: number) => n.toLocaleString("es-AR");

export default async function AdminFoodsPage() {
  const foods = await listAllFoods();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-semibold">Alimentos</h1>
          <p className="text-muted">Valores cada 100 g. Los desactivados no aparecen en los planes.</p>
        </div>
        <Link href="/admin/alimentos/nuevo" className="btn">Agregar alimento</Link>
      </div>

      {FOOD_GROUPS.map((group) => {
        const list = foods.filter((f) => f.group === group);
        return (
          <section key={group} className="card">
            <h2 className="mb-2 font-semibold">
              {FOOD_GROUP_LABELS[group]} <span className="font-normal text-muted">({list.length})</span>
            </h2>
            <ul>
              {list.map((f) => {
                const mismatch = kcalMismatchPct(f);
                return (
                  <li key={f.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border py-2 last:border-0 ${f.active ? "" : "opacity-60"}`}>
                    <div className="mr-auto min-w-0">
                      <Link href={`/admin/alimentos/${f.id}`} className="font-medium hover:underline">
                        {f.name}
                      </Link>
                      {!f.active && <span className="ml-2 text-xs text-muted">(desactivado)</span>}
                      <p className="text-sm text-muted tabular-nums">
                        {fmt(f.kcal)} kcal · P {fmt(f.proteinG)} · C {fmt(f.carbsG)} · G {fmt(f.fatG)}
                        {f.unitName && ` · 1 ${f.unitName} = ${fmt(f.unitG ?? 0)} g`}
                        {f.maxPortionG != null && ` · máx. ${fmt(f.maxPortionG)} g`}
                        {mismatch > 25 && (
                          <span className="ml-2 text-warning-fg" title="Las kcal no coinciden con los macros">
                            ⚠ revisar kcal ({mismatch} % de diferencia)
                          </span>
                        )}
                      </p>
                    </div>
                    <form action={toggleFoodActive}>
                      <input type="hidden" name="id" value={f.id} />
                      <input type="hidden" name="active" value={String(f.active)} />
                      <button type="submit" className="text-sm text-muted hover:underline">
                        {f.active ? "Desactivar" : "Activar"}
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
