import { getLatestMeasurement, getProfile } from "@/server/profile";
import { requireUser } from "@/server/session";
import { ProfileForm } from "./profile-form";

export default async function PerfilPage() {
  const user = await requireUser();
  const [profile, measurement] = await Promise.all([getProfile(user.id), getLatestMeasurement(user.id)]);

  const initial: Record<string, string> = profile
    ? {
        sex: profile.sex,
        birthDate: profile.birthDate.toISOString().slice(0, 10),
        heightCm: String(profile.heightCm),
        activityLevel: profile.activityLevel,
        weightKg: measurement ? String(measurement.weightKg) : "",
        bodyFatPct: measurement?.bodyFatPct != null ? String(measurement.bodyFatPct) : "",
      }
    : { activityLevel: "moderate" };

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-1 text-2xl font-semibold">{profile ? "Mis datos" : "Contanos de vos"}</h1>
      <p className="mb-6 text-muted">
        Con esto calculamos tus calorías y tu objetivo. Cada vez que actualices tu peso queda guardado
        para ver tu progreso.
      </p>
      <ProfileForm initial={initial} isNew={!profile} />
    </div>
  );
}
