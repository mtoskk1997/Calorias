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
- `npm run admin:grant -- <email>` — da rol de administrador a un usuario ya registrado.
  También son admin los emails de la variable `ADMIN_EMAILS`.
- Producción: Vercel + Neon (ver `docs/deploy.md`). Vercel corre `vercel-build`: chequea
  variables, aplica migraciones y compila.
- Con PGlite, los comandos de base (`db:*`, `admin:grant`) se corren con la app detenida:
  PGlite no admite dos procesos sobre la misma carpeta.

## Estructura
- `src/lib/nutrition/` — metabolismo basal, gasto diario, objetivos, macros (lógica pura)
- `src/lib/training/` — calorías por ejercicio (MET), actividades, rutinas y progresión (`routines.ts`)
- `src/db/` — esquema Drizzle y cliente (solo servidor, una instancia por proceso)
- `src/server/` — acceso a datos y guardas de sesión (`requireUser`, `requireAdmin`)
- `src/lib/progress.ts` — tendencia de peso y evaluación del progreso; `src/lib/balance.ts` — balance diario (lógica pura)
- `src/lib/nutrition/photo.ts` / `src/server/photo.ts` — foto del plato con la API de Claude (solo si hay `ANTHROPIC_API_KEY`)
- `src/app/` — pantallas: `/ingresar`, `/perfil`, `/hoy` (registro del día: comidas y actividad), `/plan`,
  `/progreso`, `/entrenar` (rutina y series), `/admin/config`, `/admin/alimentos`
- `src/lib/auth.ts` / `auth-client.ts` — Better Auth servidor / cliente
- `docs/` — plan del producto y decisiones

## Reglas
- La lógica de cálculo va en `src/lib` como funciones puras y siempre con tests.
- Unidades: kg, cm, kcal, gramos, minutos. Nada de libras ni pulgadas.
- Toda tabla con datos de usuario tiene `user_id` y toda consulta filtra por el usuario de la
  sesión (no hay RLS: el control de acceso está en el código del servidor).
- Los criterios de cálculo viven en `nutrition_config` (versionada: se inserta, nunca se edita).
  Los valores por defecto están en `src/lib/nutrition/config.ts`. Cada plan guarda su `config_id`.
- Alimentos en la tabla `food` (valores cada 100 g); no se borran, se desactivan. La carga
  inicial está en `drizzle/0003_carga_alimentos.sql` y los topes de porción en `0005`.
- `meal_log` y `activity_log` guardan los valores calculados al registrar: editar un alimento o
  cambiar el peso no cambia el historial.
- Las kcal de actividad registradas no se suman a la meta de comida: el plan ya cuenta la actividad
  prevista (`config.activity`). Se muestran como cumplimiento.
- Guardar un entrenamiento (`workout`) crea su fila en `activity_log`; borrarlo la borra.
- La foto del plato nunca registra sola: la IA propone y el usuario confirma.
- "Hoy" se calcula en la zona horaria `APP_TIMEZONE` (por defecto America/Argentina/Buenos_Aires).
- Campos nuevos en la configuración llevan `.default()` en el esquema: las versiones ya
  guardadas se leen con `normalizeConfig`.
- Los formularios aceptan coma decimal: usar `decimal()` / `normalizeDecimal` de `src/lib/decimal.ts`.
- Solo SQL compatible con PostgreSQL estándar, para que el pase a Supabase sea cambiar `DATABASE_URL`.
- Textos de la interfaz en español rioplatense.
- Nunca commitear `.env.local` ni claves.
