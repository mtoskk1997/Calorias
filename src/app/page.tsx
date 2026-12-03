import { redirect } from "next/navigation";
import { getProfile } from "@/server/profile";
import { getSession } from "@/server/session";

export default async function Home() {
  const session = await getSession();
  if (!session) redirect("/ingresar");
  const profile = await getProfile(session.user.id);
  redirect(profile ? "/plan" : "/perfil");
}
