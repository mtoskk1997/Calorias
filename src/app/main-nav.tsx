"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/hoy", label: "Hoy" },
  { href: "/plan", label: "Mi plan" },
  { href: "/entrenar", label: "Entrenar" },
  { href: "/progreso", label: "Progreso" },
  { href: "/perfil", label: "Mis datos" },
];

/** En el celular, barra fija abajo; en pantallas grandes, en la cabecera. */
export function MainNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:bg-transparent sm:pb-0"
    >
      <ul className="mx-auto grid max-w-3xl grid-cols-5 sm:flex sm:gap-4">
        {ITEMS.map((i) => {
          const active = path.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={`block py-3 text-center text-sm sm:py-0 ${active ? "font-semibold text-accent sm:text-foreground" : "text-muted hover:text-foreground"}`}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
