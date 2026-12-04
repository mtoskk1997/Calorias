import { requireAdmin } from "@/server/session";
import { AdminTabs } from "./tabs";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="space-y-6">
      <AdminTabs />
      {children}
    </div>
  );
}
