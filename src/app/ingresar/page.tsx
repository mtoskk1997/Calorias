import { redirect } from "next/navigation";
import { getSession } from "@/server/session";
import { AuthForm } from "./auth-form";

export default async function IngresarPage() {
  if (await getSession()) redirect("/");
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-2 text-2xl font-semibold">Calorias</h1>
      <p className="mb-6 text-muted">
        Cargá tus datos y te decimos cuántas calorías necesitás, cómo repartirlas y cuánto moverte.
      </p>
      <AuthForm />
    </div>
  );
}
