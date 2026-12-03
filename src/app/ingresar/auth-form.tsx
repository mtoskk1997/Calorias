"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    const res =
      mode === "signin"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: String(f.get("name")) });
    setPending(false);
    if (res.error) {
      setError(
        mode === "signin"
          ? "El email o la contraseña no coinciden. Revisalos e intentá de nuevo."
          : (res.error.message ?? "No pudimos crear la cuenta. Intentá de nuevo en un rato."),
      );
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="card">
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-md bg-border/50 p-1 text-sm" role="tablist">
        {(["signin", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={`rounded px-3 py-1.5 ${mode === m ? "bg-surface font-medium shadow-sm" : "text-muted"}`}
          >
            {m === "signin" ? "Ingresar" : "Crear cuenta"}
          </button>
        ))}
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        {mode === "signup" && (
          <div>
            <label htmlFor="name" className="label">Nombre</label>
            <input id="name" name="name" required autoComplete="name" className="input" />
          </div>
        )}
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" />
        </div>
        <div>
          <label htmlFor="password" className="label">Contraseña</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            className="input"
          />
          {mode === "signup" && <p className="hint">Mínimo 8 caracteres.</p>}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={pending} className="btn w-full">
          {mode === "signin" ? "Ingresar" : "Crear cuenta"}
        </button>
      </form>
    </div>
  );
}
