# Calorias

App web (PWA) que, a partir de los datos corporales del usuario, define su objetivo
(déficit, volumen o recomposición), arma un plan de calorías/macros con alimentos
intercambiables, registra comidas y entrenamientos, y muestra el balance real.

## Stack
- Next.js 16 (App Router, `src/`), React 19, TypeScript estricto, Tailwind 4
- PostgreSQL vía Drizzle ORM: PGlite embebido en local (`./data/pglite`), Postgres remoto
  (p. ej. Supabase) si se define `DATABASE_URL`. Migraciones en `drizzle/`.
- Better Auth (email + contraseña) sobre la misma base
- Zod para validar entradas; Vitest para tests

## Comandos
- `npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npm test`
- `npm run db:generate` (crear migración tras cambiar `src/db/schema.ts`) · `npm run db:migrate` · `npm run db:studio`

## Estructura
- `src/lib/nutrition/` — metabolismo basal, gasto diario, objetivos, macros (lógica pura)
- `src/lib/training/` — calorías por ejercicio (MET), rutinas
- `src/db/` — esquema Drizzle y cliente (solo servidor)
- `src/lib/auth.ts` / `auth-client.ts` — Better Auth servidor / cliente
- `docs/` — plan del producto y decisiones

## Reglas
- La lógica de cálculo va en `src/lib` como funciones puras y siempre con tests.
- Unidades: kg, cm, kcal, gramos, minutos. Nada de libras ni pulgadas.
- Toda tabla con datos de usuario tiene `user_id` y toda consulta filtra por el usuario de la
  sesión (no hay RLS: el control de acceso está en el código del servidor).
- Solo SQL compatible con PostgreSQL estándar, para que el pase a Supabase sea cambiar `DATABASE_URL`.
- Textos de la interfaz en español rioplatense.
- Nunca commitear `.env.local` ni claves.
