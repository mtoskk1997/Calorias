# Calorias

App web (PWA) que, a partir de los datos corporales del usuario, define su objetivo
(déficit, volumen o recomposición), arma un plan de calorías/macros con alimentos
intercambiables, registra comidas y entrenamientos, y muestra el balance real.

## Stack
- Next.js 16 (App Router, `src/`), React 19, TypeScript estricto, Tailwind 4
- Supabase: Auth, Postgres (migraciones en `supabase/migrations/`), Storage
- Zod para validar entradas; Vitest para tests

## Comandos
- `npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npm test`

## Estructura
- `src/lib/nutrition/` — metabolismo basal, gasto diario, objetivos, macros (lógica pura)
- `src/lib/training/` — calorías por ejercicio (MET), rutinas
- `src/lib/supabase/` — clientes de navegador y servidor
- `docs/` — plan del producto y decisiones

## Reglas
- La lógica de cálculo va en `src/lib` como funciones puras y siempre con tests.
- Unidades: kg, cm, kcal, gramos, minutos. Nada de libras ni pulgadas.
- Toda tabla con datos de usuario lleva Row Level Security en Supabase.
- Textos de la interfaz en español rioplatense.
- Nunca commitear `.env.local` ni claves.
