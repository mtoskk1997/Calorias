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

## Criterios de cálculo (editables desde /admin/config)
- Objetivo por % de grasa — hombres: <12 volumen, 12–18 recomposición, 18–25 déficit moderado,
  >25 déficit agresivo. Mujeres: <20, 20–26, 26–33, >33.
- Calorías sobre mantenimiento: volumen +10 %, recomposición −10 %, déficit −20 %, agresivo −25 %.
  Nunca por debajo del metabolismo basal ni de 1500 kcal (hombres) / 1200 kcal (mujeres).
- Proteína 2,6 g/kg de masa magra (2,3 en volumen); grasas 0,8 g/kg de peso y mínimo 20 % de
  las kcal; carbohidratos, el resto.
- Actividad: 8.000–10.000 pasos y 3–4 días de gimnasio en déficit/recomposición; 4 días en volumen.
- Sin % de grasa cargado se estima por IMC (Deurenberg), avisando que es impreciso.
- El usuario puede elegir otro objetivo; la app muestra un aviso.

- Comidas: desayuno 25 %, almuerzo 30 %, merienda 15 %, cena 30 % (editable). En cada comida,
  opciones intercambiables por grupo con la cantidad que cubre la meta de ese macro. Las grasas
  agregadas cubren el 50 % de las grasas de la comida (el resto viene de los otros alimentos).
  Cada alimento tiene una porción máxima razonable (editable): si no alcanza para la meta, se
  muestra igual con lo que cubre y se sugiere completar con otro. Verduras: mínimo 150 g libres en
  comidas principales.
- Armado del plato (/hoy): el usuario carga lo que come; la app muestra lo consumido contra la meta
  del día y de cada comida, y sugiere con qué completar lo que falta (las grasas se sugieren según lo
  que realmente falta, porque cuentan las de lo ya elegido).

## Hecho
- Login, perfil con historial de peso, diagnóstico y plan, rol admin y panel de criterios.
- Tabla de 65 alimentos (USDA) editable en /admin/alimentos y comidas con opciones en el plan.
- Registro diario de comidas con sugerencias para completar.
- Progreso: pesajes, gráfico con tendencia y rango esperado, y evaluación. Desde los 14 días con
  el objetivo y con 4 pesajes en los últimos 21 días se calcula el ritmo (regresión lineal). Si está
  fuera del rango esperado (±0,1 kg/sem), se sugiere ajustar la meta ±150 kcal (tope ±500). Si
  registró comidas al menos la mitad de los días y comió >10 % más que la meta, no se baja la meta:
  se avisa que primero hay que cumplirla. El ajuste se conserva mientras no cambie el objetivo.
- Actividad (/hoy): pasos del día, caminata/trote (con distancia opcional para calcular la
  velocidad), bici, gimnasio, funcional, deporte y natación. kcal netas = (MET − 1) × kg × horas
  (se descuenta el reposo, que ya está en el basal). Pasos → minutos con largo de paso 0,415 ×
  altura a 4,8 km/h. Las kcal quemadas **no se suman** a lo que se puede comer: el gasto diario del
  plan ya incluye la actividad prevista; se muestran para ver si se cumple (pasos contra la meta,
  días de entrenamiento de la semana contra la meta). Si el día se pasa de la meta, se sugieren
  minutos de caminata rápida para compensar (hasta 90 min; más que eso no se aconseja).

- Balance (/progreso): últimos 7 días con lo comido contra la meta, déficit promedio contra el
  mantenimiento del plan (que ya incluye la actividad prevista) y cambio de peso que implica
  (7.700 kcal ≈ 1 kg; solo con 3 días o más registrados; hoy no cuenta porque no terminó).
- Rutinas (/entrenar): plantillas cuerpo completo 2 días, cuerpo completo 3 días y torso/piernas 4
  días; la sugerida sale de los días de gimnasio del plan y el usuario puede elegir otra. Cada fila
  tiene ejercicios intercambiables. Progresión doble: con el mismo peso se suman repeticiones hasta el
  tope del rango en todas las series; ahí se sube el incremento del ejercicio (1–5 kg) y se vuelve al
  mínimo. Si todas las series quedan debajo del mínimo, se baja ~10 %. En ejercicios con el peso del
  cuerpo, al completar el rango se sugiere lastre o una variante más difícil. Rota los días (A → B →
  C) según el último entrenamiento. Guardar un entrenamiento crea también la actividad "gimnasio"
  del día (kcal y meta semanal); borrarlo borra esa actividad.
- Etapa 2 — foto del plato (/hoy, botón "Cargar con foto" en cada comida): el navegador achica la
  foto (1280 px, JPEG) y la API de Claude (visión + salida estructurada) devuelve alimentos de la
  tabla con gramos estimados y confianza. Nada se guarda sin confirmar: el usuario marca, corrige
  alimento y gramos, y agrega. Lo que no está en la tabla queda desmarcado. Solo aparece si está
  `ANTHROPIC_API_KEY` (modelo configurable con `PHOTO_MODEL`).

- Reparto de la proteína entre comidas (/admin/config, "Proteína repartida en partes iguales"): un
  % de la proteína del día va igual a todas las comidas y el resto sigue el % de calorías. Por defecto
  0 % (igual que las calorías). Las kcal de cada comida no cambian: los carbohidratos compensan.
  Se aplica al plan y a las metas por comida de /hoy.

## Próximo (a definir)
- Nada pendiente del plan original. Ideas a evaluar: progresión por ejercicio en un gráfico, metas
  de pasos que se ajusten solas, recordatorios.

## Limitaciones a comunicar al usuario
- Las calorías quemadas son estimaciones (±15–25 %); el plan se recalibra con el peso real.
- Los gramos estimados desde una foto son aproximados (aceites y salsas casi no se ven): pesar la
  comida sigue siendo lo más preciso.
- El balance depende de registrar todo lo comido: si faltan cosas, el déficit parece mayor.
