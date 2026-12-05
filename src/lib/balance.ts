import { addDays } from "./date";

/** kcal aproximadas de 1 kg de peso corporal (mezcla de grasa y agua). */
export const KCAL_PER_KG = 7700;
/** Con menos días registrados que esto no se estima el cambio de peso. */
export const MIN_LOGGED_DAYS_FOR_ESTIMATE = 3;

export interface DayTotals {
  day: string;
  kcal: number;
}

export interface DayActivityTotals {
  day: string;
  kcal: number;
  gym: boolean;
}

export interface BalanceDay {
  day: string;
  /** null = no registró comidas ese día. */
  eatenKcal: number | null;
  /** Comido − meta (positivo = se pasó). */
  diffKcal: number | null;
  burnedKcal: number;
  gym: boolean;
  /** Hoy no cuenta en el resumen: el día no terminó. */
  isToday: boolean;
}

export interface Balance {
  days: BalanceDay[];
  /** Días cerrados con comidas registradas. */
  loggedDays: number;
  avgEatenKcal: number | null;
  /** Promedio de (comido − meta) en los días registrados. */
  avgDiffKcal: number | null;
  /** Promedio diario de (mantenimiento − comido): positivo = déficit. */
  avgDeficitKcal: number | null;
  /** Cambio de peso semanal que implica ese balance (negativo = bajar). null si hay pocos días. */
  estimatedKgPerWeek: number | null;
  burnedKcal: number;
  gymDays: number;
}

export interface BalanceInput {
  /** Último día del período (normalmente hoy). */
  to: string;
  days: number;
  today: string;
  targetKcal: number;
  maintenanceKcal: number;
  intake: DayTotals[];
  activity: DayActivityTotals[];
}

/**
 * Balance diario de los últimos `days` días: lo comido contra la meta y contra el mantenimiento.
 * El mantenimiento del plan ya incluye la actividad prevista, por eso la actividad registrada
 * se informa aparte y no se resta del balance.
 */
export function computeBalance(input: BalanceInput): Balance {
  const intakeByDay = new Map<string, number>();
  for (const r of input.intake) intakeByDay.set(r.day, (intakeByDay.get(r.day) ?? 0) + r.kcal);
  const burnedByDay = new Map<string, number>();
  const gymByDay = new Set<string>();
  for (const a of input.activity) {
    burnedByDay.set(a.day, (burnedByDay.get(a.day) ?? 0) + a.kcal);
    if (a.gym) gymByDay.add(a.day);
  }

  const days: BalanceDay[] = [];
  for (let i = input.days - 1; i >= 0; i--) {
    const day = addDays(input.to, -i);
    const eaten = intakeByDay.get(day);
    days.push({
      day,
      eatenKcal: eaten == null ? null : Math.round(eaten),
      diffKcal: eaten == null ? null : Math.round(eaten - input.targetKcal),
      burnedKcal: Math.round(burnedByDay.get(day) ?? 0),
      gym: gymByDay.has(day),
      isToday: day === input.today,
    });
  }

  const closed = days.filter((d) => !d.isToday && d.eatenKcal != null);
  const n = closed.length;
  const avg = (f: (d: BalanceDay) => number) => (n ? Math.round(closed.reduce((t, d) => t + f(d), 0) / n) : null);
  const avgEatenKcal = avg((d) => d.eatenKcal!);
  const avgDeficitKcal = avgEatenKcal == null ? null : input.maintenanceKcal - avgEatenKcal;

  return {
    days,
    loggedDays: n,
    avgEatenKcal,
    avgDiffKcal: avg((d) => d.diffKcal!),
    avgDeficitKcal,
    estimatedKgPerWeek:
      n >= MIN_LOGGED_DAYS_FOR_ESTIMATE && avgDeficitKcal != null
        ? Math.round((-avgDeficitKcal * 7 * 100) / KCAL_PER_KG) / 100
        : null,
    burnedKcal: days.reduce((t, d) => t + d.burnedKcal, 0),
    gymDays: days.filter((d) => d.gym).length,
  };
}
