import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export async function requireUser() {
  const session = await getSession();
  if (!session) redirect("/ingresar");
  return session.user;
}

/** Emails con acceso de admin definidos en ADMIN_EMAILS (separados por coma), además del rol en la base. */
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export function isAdmin(user: { role?: string | null; email: string }) {
  return user.role === "admin" || ADMIN_EMAILS.includes(user.email.toLowerCase());
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdmin(user)) redirect("/plan");
  return user;
}
