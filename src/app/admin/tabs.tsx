"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin/config", label: "Criterios" },
  { href: "/admin/alimentos", label: "Alimentos" },
];

export function AdminTabs() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 border-b border-border" aria-label="Administración">
      {TABS.map((t) => {
        const active = path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${active ? "border-accent font-medium" : "border-transparent text-muted hover:text-foreground"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
