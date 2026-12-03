# Plan del producto

## Decisiones tomadas
- Web instalable (PWA), multiusuario con login.
- Análisis de fotos con IA: etapa 2. Primero, carga manual de cantidades.
- Base de datos: PGlite local mientras se desarrolla (sin cupo libre en Supabase). Para
  pasar a Supabase: crear el proyecto, poner su connection string en `DATABASE_URL` y correr
  `npm run db:migrate`. Better Auth se mantiene; Supabase se usa solo como servidor Postgres.

## Etapa 1 (núcleo)
1. **Perfil**: sexo, edad, peso, altura, % de grasa, nivel de actividad.
2. **Diagnóstico**: gasto basal por Katch-McArdle (Mifflin-St Jeor si no hay % de grasa),
   gasto diario y objetivo (déficit / volumen / recomposición).
3. **Plan nutricional**: calorías y macros diarios; alimentos intercambiables por grupo
   (proteína, carbohidrato, grasa, verdura).
4. **Registro de platos**: el usuario carga alimentos y gramos; se compara contra la meta.
5. **Entrenamiento**: rutinas de gimnasio y caminatas; calorías quemadas por MET.
6. **Progreso**: balance diario/semanal y registro de peso; ajuste del plan según la
   evolución real.

## Etapa 2
- Foto del plato → identificación de alimentos y estimación de gramos (API de Claude con
  visión), con confirmación y corrección del usuario.

## Pendiente de definir
- Umbrales de % de grasa para elegir el objetivo y el tamaño del déficit o superávit.
- Fuente de la tabla de alimentos (p. ej. tabla argentina de composición o USDA).
- Aviso médico en el registro.

## Limitaciones a comunicar al usuario
- Las calorías quemadas son estimaciones (±15–25 %); el plan se recalibra con el peso real.
