import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { getSession, isAdmin as checkAdmin } from "@/server/session";
import { SignOutButton } from "./sign-out-button";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Calorias",
  appleWebApp: { capable: true, title: "Calorias", statusBarStyle: "default" },
  description: "Tu plan de alimentación y entrenamiento según tus datos.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1917" },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();
  const isAdmin = session ? checkAdmin(session.user) : false;

  return (
    <html lang="es-AR">
      <body className={`${geistSans.variable} font-sans antialiased`}>
        <header className="border-b border-border bg-surface">
          <nav className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3 text-sm">
            <Link href="/" className="mr-auto font-semibold text-base">
              Calorias
            </Link>
            {session && (
              <>
                <Link href="/hoy" className="hover:underline">Hoy</Link>
                <Link href="/plan" className="hover:underline">Mi plan</Link>
                <Link href="/perfil" className="hover:underline">Mis datos</Link>
                {isAdmin && <Link href="/admin/config" className="hover:underline">Admin</Link>}
                <SignOutButton />
              </>
            )}
          </nav>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
