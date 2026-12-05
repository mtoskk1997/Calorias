import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { NutritionConfig } from "@/lib/nutrition/config";

// Tablas de Better Auth. Los nombres de campo deben coincidir con los que espera la librería.

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  // Plugin admin de Better Auth
  role: text("role").default("user"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  impersonatedBy: text("impersonated_by"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ── Dominio ─────────────────────────────────────────────────────────────

export const sexEnum = pgEnum("sex", ["male", "female"]);
export const activityLevelEnum = pgEnum("activity_level", [
  "sedentary",
  "light",
  "moderate",
  "active",
  "very_active",
]);
export const goalEnum = pgEnum("goal", ["bulk", "recomp", "cut", "aggressive_cut"]);

/** Datos que cambian poco. El peso y el % de grasa van en `bodyMeasurement`. */
export const profile = pgTable("profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  sex: sexEnum("sex").notNull(),
  birthDate: date("birth_date", { mode: "date" }).notNull(),
  heightCm: doublePrecision("height_cm").notNull(),
  activityLevel: activityLevelEnum("activity_level").notNull(),
  /** Rutina de gimnasio elegida (clave de ROUTINES). null = la sugerida según el plan. */
  routine: text("routine"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Historial de peso y % de grasa (base para medir el progreso). */
export const bodyMeasurement = pgTable(
  "body_measurement",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    measuredAt: timestamp("measured_at").notNull().defaultNow(),
    weightKg: doublePrecision("weight_kg").notNull(),
    bodyFatPct: doublePrecision("body_fat_pct"),
  },
  (t) => [index("body_measurement_user_idx").on(t.userId, t.measuredAt)],
);

/** Configuración versionada: nunca se edita una fila, se inserta una nueva. La vigente es la de mayor id. */
export const nutritionConfig = pgTable("nutrition_config", {
  id: serial("id").primaryKey(),
  config: jsonb("config").$type<NutritionConfig>().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
});

/** Plan calculado. Guarda los datos de entrada y la versión de configuración usada. */
export const plan = pgTable(
  "plan",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    /** null = valores por defecto del código. */
    configId: integer("config_id").references(() => nutritionConfig.id),
    measurementId: integer("measurement_id")
      .notNull()
      .references(() => bodyMeasurement.id),
    age: integer("age").notNull(),
    activityLevel: activityLevelEnum("activity_level").notNull(),
    goal: goalEnum("goal").notNull(),
    recommendedGoal: goalEnum("recommended_goal").notNull(),
    bodyFatPct: doublePrecision("body_fat_pct").notNull(),
    bodyFatEstimated: boolean("body_fat_estimated").notNull(),
    bmr: integer("bmr").notNull(),
    maintenanceKcal: integer("maintenance_kcal").notNull(),
    targetKcal: integer("target_kcal").notNull(),
    proteinG: integer("protein_g").notNull(),
    fatG: integer("fat_g").notNull(),
    carbsG: integer("carbs_g").notNull(),
    /** Ajuste acumulado por la evaluación del progreso (kcal). */
    adjustKcal: integer("adjust_kcal").notNull().default(0),
  },
  (t) => [index("plan_user_idx").on(t.userId, t.createdAt)],
);

export const foodGroupEnum = pgEnum("food_group", ["protein", "carb", "fat", "fruit", "vegetable"]);

/** Tabla de alimentos (valores cada 100 g). Editable por el admin; no se borra, se desactiva. */
export const food = pgTable(
  "food",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull().unique(),
    group: foodGroupEnum("group").notNull(),
    kcal: doublePrecision("kcal").notNull(),
    proteinG: doublePrecision("protein_g").notNull(),
    carbsG: doublePrecision("carbs_g").notNull(),
    fatG: doublePrecision("fat_g").notNull(),
    unitName: text("unit_name"),
    unitG: doublePrecision("unit_g"),
    /** Porción máxima razonable en una comida (g). null = sin tope. */
    maxPortionG: doublePrecision("max_portion_g"),
    forMain: boolean("for_main").notNull().default(true),
    forSnack: boolean("for_snack").notNull().default(true),
    active: boolean("active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    source: text("source"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("food_group_idx").on(t.group, t.sortOrder)],
);

/** Lo que el usuario comió. Guarda los valores calculados para que editar un alimento no cambie el historial. */
export const mealLog = pgTable(
  "meal_log",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    meal: text("meal").notNull(),
    foodId: integer("food_id")
      .notNull()
      .references(() => food.id),
    foodName: text("food_name").notNull(),
    grams: doublePrecision("grams").notNull(),
    kcal: doublePrecision("kcal").notNull(),
    proteinG: doublePrecision("protein_g").notNull(),
    carbsG: doublePrecision("carbs_g").notNull(),
    fatG: doublePrecision("fat_g").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("meal_log_user_day_idx").on(t.userId, t.day)],
);

/** Actividad física registrada. Guarda MET y kcal calculadas al registrar. */
export const activityLog = pgTable(
  "activity_log",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    type: text("type").notNull(),
    intensity: text("intensity"),
    minutes: doublePrecision("minutes").notNull(),
    distanceKm: doublePrecision("distance_km"),
    steps: integer("steps"),
    met: doublePrecision("met").notNull(),
    kcal: doublePrecision("kcal").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("activity_log_user_day_idx").on(t.userId, t.day)],
);

/** Entrenamiento de gimnasio con su rutina. Crea también una fila en activity_log (kcal y meta semanal). */
export const workout = pgTable(
  "workout",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    routine: text("routine").notNull(),
    routineDay: text("routine_day").notNull(),
    minutes: doublePrecision("minutes").notNull(),
    activityLogId: integer("activity_log_id").references(() => activityLog.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("workout_user_day_idx").on(t.userId, t.day)],
);

/** Series de un entrenamiento. */
export const workoutSet = pgTable(
  "workout_set",
  {
    id: serial("id").primaryKey(),
    workoutId: integer("workout_id")
      .notNull()
      .references(() => workout.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    slot: integer("slot").notNull(),
    exercise: text("exercise").notNull(),
    setNo: integer("set_no").notNull(),
    reps: integer("reps").notNull(),
    weightKg: doublePrecision("weight_kg"),
  },
  (t) => [index("workout_set_user_exercise_idx").on(t.userId, t.exercise, t.workoutId)],
);
