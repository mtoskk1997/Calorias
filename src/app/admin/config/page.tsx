import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { nutritionConfig, user } from "@/db/schema";
import { configToForm } from "@/lib/nutrition/config-form";
import { getActiveConfig } from "@/server/config";
import { requireAdmin } from "@/server/session";
import { restoreDefaults } from "./actions";
import { ConfigForm } from "./config-form";

export default async function AdminConfigPage() {
  await requireAdmin();
  const [active, history] = await Promise.all([
    getActiveConfig(),
    db
      .select({ id: nutritionConfig.id, createdAt: nutritionConfig.createdAt, email: user.email })
      .from(nutritionConfig)
      .leftJoin(user, eq(user.id, nutritionConfig.createdBy))
      .orderBy(desc(nutritionConfig.id))
      .limit(10),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Criterios de cálculo</h1>
        <p className="text-muted">
          Cada vez que guardás se crea una versión nueva. Los planes ya calculados no cambian: los
          usuarios ven un aviso para recalcular.
        </p>
      </div>

      <ConfigForm initial={configToForm(active.config)} />

      <section className="card">
        <h2 className="mb-3 font-semibold">Versiones</h2>
        {history.length === 0 ? (
          <p className="text-muted">Se están usando los valores por defecto. Todavía no se guardó ninguna versión.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {history.map((h) => (
              <li key={h.id} className="tabular-nums">
                <span className="font-medium">v{h.id}</span>
                {h.id === active.id && <span className="ml-2 rounded bg-accent/15 px-1.5 text-accent">vigente</span>}
                <span className="ml-2 text-muted">
                  {h.createdAt.toLocaleString("es-AR")} · {h.email ?? "usuario eliminado"}
                </span>
              </li>
            ))}
          </ul>
        )}
        <form action={restoreDefaults} className="mt-4">
          <button type="submit" className="btn-secondary">Volver a los valores por defecto</button>
        </form>
      </section>
    </div>
  );
}
