/**
 * Rutinas de gimnasio: catálogo de ejercicios, plantillas según los días por semana y
 * progresión doble (primero repeticiones, después peso).
 */

export interface Exercise {
  name: string;
  /** Cuánto se sube el peso cuando se completa el rango de repeticiones (kg). */
  incrementKg: number;
  /** Se hace con el peso del cuerpo; el peso cargado es lastre opcional. */
  bodyweight?: boolean;
  /** El peso se anota por mancuerna. */
  perDumbbell?: boolean;
}

export const EXERCISES = {
  squat: { name: "Sentadilla con barra", incrementKg: 2.5 },
  leg_press: { name: "Prensa de piernas", incrementKg: 5 },
  goblet_squat: { name: "Sentadilla goblet", incrementKg: 2, perDumbbell: true },
  romanian_deadlift: { name: "Peso muerto rumano", incrementKg: 2.5 },
  deadlift: { name: "Peso muerto", incrementKg: 5 },
  hip_thrust: { name: "Hip thrust", incrementKg: 5 },
  lunge: { name: "Estocadas con mancuernas", incrementKg: 2, perDumbbell: true },
  leg_curl: { name: "Camilla de isquiotibiales", incrementKg: 2.5 },
  leg_extension: { name: "Sillón de cuádriceps", incrementKg: 2.5 },
  calf_raise: { name: "Gemelos en máquina", incrementKg: 5 },
  bench_press: { name: "Press de banca con barra", incrementKg: 2.5 },
  db_bench: { name: "Press de banca con mancuernas", incrementKg: 2, perDumbbell: true },
  incline_db: { name: "Press inclinado con mancuernas", incrementKg: 2, perDumbbell: true },
  pushup: { name: "Flexiones de brazos", incrementKg: 2.5, bodyweight: true },
  ohp: { name: "Press militar con barra", incrementKg: 2.5 },
  db_shoulder: { name: "Press de hombros con mancuernas", incrementKg: 2, perDumbbell: true },
  lateral_raise: { name: "Elevaciones laterales", incrementKg: 1, perDumbbell: true },
  dips: { name: "Fondos en paralelas", incrementKg: 2.5, bodyweight: true },
  triceps_pushdown: { name: "Tríceps en polea", incrementKg: 2.5 },
  pullup: { name: "Dominadas", incrementKg: 2.5, bodyweight: true },
  lat_pulldown: { name: "Jalón al pecho", incrementKg: 2.5 },
  barbell_row: { name: "Remo con barra", incrementKg: 2.5 },
  db_row: { name: "Remo con mancuerna", incrementKg: 2, perDumbbell: true },
  cable_row: { name: "Remo en polea baja", incrementKg: 2.5 },
  face_pull: { name: "Face pull", incrementKg: 2.5 },
  biceps_curl: { name: "Curl de bíceps con mancuernas", incrementKg: 1, perDumbbell: true },
  cable_crunch: { name: "Abdominales en polea", incrementKg: 2.5 },
  hanging_knee_raise: { name: "Elevación de rodillas colgado", incrementKg: 2.5, bodyweight: true },
} satisfies Record<string, Exercise>;

export type ExerciseKey = keyof typeof EXERCISES;
export const isExerciseKey = (k: string): k is ExerciseKey => k in EXERCISES;
export const exercise = (k: ExerciseKey): Exercise => EXERCISES[k];

export interface Slot {
  /** Ejercicios intercambiables: el primero es el sugerido. */
  options: ExerciseKey[];
  sets: number;
  /** Rango de repeticiones [mín, máx]. */
  reps: [number, number];
}

export interface RoutineDay {
  key: string;
  name: string;
  slots: Slot[];
}

export interface Routine {
  label: string;
  description: string;
  days: RoutineDay[];
}

const s = (options: ExerciseKey[], sets: number, reps: [number, number]): Slot => ({ options, sets, reps });

export const ROUTINES = {
  full_body_2: {
    label: "Cuerpo completo, 2 días",
    description: "Dos entrenamientos distintos (A y B) que se alternan. Para 2 días por semana.",
    days: [
      {
        key: "A",
        name: "Día A",
        slots: [
          s(["squat", "leg_press", "goblet_squat"], 3, [6, 10]),
          s(["bench_press", "db_bench", "pushup"], 3, [6, 10]),
          s(["lat_pulldown", "pullup"], 3, [8, 12]),
          s(["leg_curl"], 2, [10, 15]),
          s(["lateral_raise"], 2, [12, 15]),
          s(["cable_crunch", "hanging_knee_raise"], 2, [10, 15]),
        ],
      },
      {
        key: "B",
        name: "Día B",
        slots: [
          s(["romanian_deadlift", "hip_thrust"], 3, [6, 10]),
          s(["ohp", "db_shoulder"], 3, [6, 10]),
          s(["barbell_row", "db_row", "cable_row"], 3, [8, 12]),
          s(["lunge", "leg_press"], 2, [8, 12]),
          s(["biceps_curl"], 2, [10, 15]),
          s(["triceps_pushdown", "dips"], 2, [10, 15]),
        ],
      },
    ],
  },
  full_body_3: {
    label: "Cuerpo completo, 3 días",
    description: "Tres entrenamientos (A, B y C) de todo el cuerpo. Para 3 días por semana, con un día de descanso entre medio.",
    days: [
      {
        key: "A",
        name: "Día A",
        slots: [
          s(["squat", "leg_press", "goblet_squat"], 3, [6, 10]),
          s(["bench_press", "db_bench", "pushup"], 3, [6, 10]),
          s(["lat_pulldown", "pullup"], 3, [8, 12]),
          s(["leg_curl"], 2, [10, 15]),
          s(["lateral_raise"], 2, [12, 15]),
        ],
      },
      {
        key: "B",
        name: "Día B",
        slots: [
          s(["romanian_deadlift", "deadlift"], 3, [6, 10]),
          s(["ohp", "db_shoulder"], 3, [6, 10]),
          s(["barbell_row", "db_row", "cable_row"], 3, [8, 12]),
          s(["lunge", "leg_extension"], 2, [8, 12]),
          s(["biceps_curl"], 2, [10, 15]),
          s(["cable_crunch", "hanging_knee_raise"], 2, [10, 15]),
        ],
      },
      {
        key: "C",
        name: "Día C",
        slots: [
          s(["leg_press", "goblet_squat", "squat"], 3, [8, 12]),
          s(["incline_db", "dips"], 3, [8, 12]),
          s(["cable_row", "db_row"], 3, [8, 12]),
          s(["hip_thrust", "romanian_deadlift"], 3, [8, 12]),
          s(["triceps_pushdown"], 2, [10, 15]),
          s(["face_pull"], 2, [12, 15]),
        ],
      },
    ],
  },
  upper_lower_4: {
    label: "Torso y piernas, 4 días",
    description: "Dos días de torso y dos de piernas, alternados. Para 4 días por semana.",
    days: [
      {
        key: "TA",
        name: "Torso A",
        slots: [
          s(["bench_press", "db_bench"], 4, [6, 10]),
          s(["barbell_row", "db_row"], 4, [6, 10]),
          s(["ohp", "db_shoulder"], 3, [8, 12]),
          s(["lat_pulldown", "pullup"], 3, [8, 12]),
          s(["lateral_raise"], 2, [12, 15]),
          s(["triceps_pushdown", "dips"], 2, [10, 15]),
        ],
      },
      {
        key: "PA",
        name: "Piernas A",
        slots: [
          s(["squat", "leg_press"], 4, [6, 10]),
          s(["romanian_deadlift"], 3, [8, 10]),
          s(["leg_curl"], 3, [10, 15]),
          s(["calf_raise"], 3, [10, 15]),
          s(["cable_crunch", "hanging_knee_raise"], 2, [10, 15]),
        ],
      },
      {
        key: "TB",
        name: "Torso B",
        slots: [
          s(["incline_db", "bench_press"], 3, [8, 12]),
          s(["pullup", "lat_pulldown"], 4, [6, 10]),
          s(["cable_row", "db_row"], 3, [8, 12]),
          s(["db_shoulder", "ohp"], 3, [8, 12]),
          s(["biceps_curl"], 3, [10, 15]),
          s(["face_pull"], 2, [12, 15]),
        ],
      },
      {
        key: "PB",
        name: "Piernas B",
        slots: [
          s(["leg_press", "goblet_squat"], 3, [8, 12]),
          s(["hip_thrust", "deadlift"], 3, [8, 12]),
          s(["lunge"], 3, [8, 12]),
          s(["leg_extension"], 2, [12, 15]),
          s(["calf_raise"], 3, [10, 15]),
          s(["hanging_knee_raise", "cable_crunch"], 2, [10, 15]),
        ],
      },
    ],
  },
} satisfies Record<string, Routine>;

export type RoutineKey = keyof typeof ROUTINES;
export const ROUTINE_KEYS = Object.keys(ROUTINES) as RoutineKey[];
export const isRoutineKey = (k: unknown): k is RoutineKey => typeof k === "string" && k in ROUTINES;

/** Rutina sugerida según los días de gimnasio por semana del plan. */
export function defaultRoutine(gymDays: number): RoutineKey {
  if (gymDays <= 2) return "full_body_2";
  if (gymDays === 3) return "full_body_3";
  return "upper_lower_4";
}

/** Día que toca después del último hecho (rotación A → B → C → A…). */
export function nextRoutineDay(routine: Routine, lastDayKey: string | null): RoutineDay {
  const i = routine.days.findIndex((d) => d.key === lastDayKey);
  return routine.days[(i + 1) % routine.days.length];
}

// ── Progresión ──────────────────────────────────────────────────────────

export interface SetLog {
  reps: number;
  /** null = sin peso (ejercicios con el peso del cuerpo). */
  weightKg: number | null;
}

export type SuggestionKind = "first" | "increase" | "repeat" | "deload";

export interface Suggestion {
  kind: SuggestionKind;
  /** Peso sugerido (kg). null = sin peso o a elegir. */
  weightKg: number | null;
  reps: [number, number];
  text: string;
}

const roundTo = (x: number, step: number) => Math.round(x / step) * step;
const kg = (n: number) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg`;

/**
 * Progresión doble: con un peso fijo se buscan más repeticiones hasta completar el tope del rango
 * en todas las series; ahí se sube el peso y se vuelve al mínimo del rango. Si en todas las series
 * quedó por debajo del mínimo, se baja ~10 %.
 */
export function suggestNext(ex: Exercise, slot: Slot, last: SetLog[] | null): Suggestion {
  const [min, max] = slot.reps;
  const per = ex.perDumbbell ? " por mancuerna" : "";
  if (!last || last.length === 0) {
    return {
      kind: "first",
      weightKg: null,
      reps: slot.reps,
      text: ex.bodyweight
        ? `Primera vez: hacé ${slot.sets} series de ${min} a ${max} repeticiones.`
        : `Primera vez: elegí un peso${per} con el que llegues a ${max} repeticiones dejando 2 en reserva.`,
    };
  }

  const w = Math.max(...last.map((x) => x.weightKg ?? 0));
  const atWeight = last.filter((x) => (x.weightKg ?? 0) === w);
  const completed = atWeight.length >= slot.sets && atWeight.every((x) => x.reps >= max);
  const allBelow = last.every((x) => x.reps < min);

  if (w === 0) {
    // Solo con el peso del cuerpo.
    if (completed) {
      return {
        kind: "increase",
        weightKg: null,
        reps: slot.reps,
        text: `Completaste ${slot.sets}×${max}: sumá lastre (${kg(ex.incrementKg)}) o pasá a una variante más difícil.`,
      };
    }
    return { kind: "repeat", weightKg: null, reps: slot.reps, text: `Buscá sumar 1 repetición por serie (hasta ${max}).` };
  }

  if (completed) {
    const next = w + ex.incrementKg;
    return {
      kind: "increase",
      weightKg: next,
      reps: [min, max],
      text: `Completaste ${slot.sets}×${max} con ${kg(w)}: subí a ${kg(next)}${per} y volvé a ${min} repeticiones.`,
    };
  }
  if (allBelow) {
    const next = Math.max(ex.incrementKg, roundTo(w * 0.9, ex.incrementKg));
    if (next < w) {
      return {
        kind: "deload",
        weightKg: next,
        reps: [min, max],
        text: `No llegaste a ${min} repeticiones: bajá a ${kg(next)}${per} y volvé a progresar desde ahí.`,
      };
    }
  }
  return {
    kind: "repeat",
    weightKg: w,
    reps: [min, max],
    text: `Repetí ${kg(w)}${per} y buscá sumar repeticiones hasta ${slot.sets}×${max}.`,
  };
}

/** Volumen de una sesión: kg × repeticiones (los ejercicios sin peso no suman). */
export const sessionVolume = (sets: SetLog[]) => sets.reduce((t, x) => t + (x.weightKg ?? 0) * x.reps, 0);
