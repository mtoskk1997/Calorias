import { describe, expect, it } from "vitest";
import {
  defaultRoutine,
  EXERCISES,
  nextRoutineDay,
  ROUTINES,
  sessionVolume,
  type Slot,
  suggestNext,
} from "./routines";
import { parseWorkoutForm } from "./workout-form";

const slot: Slot = { options: ["bench_press"], sets: 3, reps: [6, 10] };
const bench = EXERCISES.bench_press;

describe("plantillas", () => {
  it("todas las opciones existen en el catálogo y los rangos son válidos", () => {
    for (const r of Object.values(ROUTINES)) {
      for (const d of r.days) {
        expect(d.slots.length).toBeGreaterThan(0);
        for (const s of d.slots) {
          for (const o of s.options) expect(EXERCISES).toHaveProperty(o);
          expect(s.reps[0]).toBeLessThan(s.reps[1]);
          expect(s.sets).toBeGreaterThan(0);
        }
      }
    }
  });

  it("elige la rutina según los días por semana", () => {
    expect(defaultRoutine(2)).toBe("full_body_2");
    expect(defaultRoutine(3)).toBe("full_body_3");
    expect(defaultRoutine(4)).toBe("upper_lower_4");
    expect(defaultRoutine(6)).toBe("upper_lower_4");
  });

  it("rota los días y vuelve al primero", () => {
    const r = ROUTINES.full_body_3;
    expect(nextRoutineDay(r, null).key).toBe("A");
    expect(nextRoutineDay(r, "A").key).toBe("B");
    expect(nextRoutineDay(r, "C").key).toBe("A");
    expect(nextRoutineDay(r, "TA").key).toBe("A"); // día de otra rutina
  });
});

describe("suggestNext", () => {
  it("sin historial pide elegir un peso", () => {
    const s = suggestNext(bench, slot, null);
    expect(s.kind).toBe("first");
    expect(s.weightKg).toBeNull();
  });

  it("sube el peso al completar el tope en todas las series", () => {
    const s = suggestNext(bench, slot, [
      { reps: 10, weightKg: 60 },
      { reps: 10, weightKg: 60 },
      { reps: 11, weightKg: 60 },
    ]);
    expect(s).toMatchObject({ kind: "increase", weightKg: 62.5, reps: [6, 10] });
  });

  it("repite el peso si falta alguna serie o repeticiones", () => {
    expect(suggestNext(bench, slot, [{ reps: 10, weightKg: 60 }, { reps: 10, weightKg: 60 }]).kind).toBe("repeat");
    const s = suggestNext(bench, slot, [
      { reps: 10, weightKg: 60 },
      { reps: 9, weightKg: 60 },
      { reps: 8, weightKg: 60 },
    ]);
    expect(s).toMatchObject({ kind: "repeat", weightKg: 60 });
  });

  it("toma el peso más alto como peso de trabajo", () => {
    const s = suggestNext(bench, slot, [
      { reps: 10, weightKg: 50 },
      { reps: 10, weightKg: 60 },
      { reps: 10, weightKg: 60 },
    ]);
    // Solo 2 series con 60 kg: todavía no se sube.
    expect(s).toMatchObject({ kind: "repeat", weightKg: 60 });
  });

  it("baja ~10 % si quedó debajo del mínimo en todas las series", () => {
    const s = suggestNext(bench, slot, [
      { reps: 4, weightKg: 80 },
      { reps: 4, weightKg: 80 },
      { reps: 3, weightKg: 80 },
    ]);
    expect(s).toMatchObject({ kind: "deload", weightKg: 72.5 });
  });

  it("no baja por debajo de un incremento", () => {
    const s = suggestNext(EXERCISES.lateral_raise, { options: ["lateral_raise"], sets: 2, reps: [12, 15] }, [
      { reps: 8, weightKg: 1 },
      { reps: 8, weightKg: 1 },
    ]);
    expect(s.kind).toBe("repeat");
    expect(s.weightKg).toBe(1);
  });

  it("con el peso del cuerpo progresa en repeticiones y después sugiere lastre", () => {
    const pull: Slot = { options: ["pullup"], sets: 3, reps: [6, 10] };
    expect(suggestNext(EXERCISES.pullup, pull, [{ reps: 7, weightKg: null }]).kind).toBe("repeat");
    const s = suggestNext(EXERCISES.pullup, pull, [
      { reps: 10, weightKg: null },
      { reps: 10, weightKg: null },
      { reps: 10, weightKg: null },
    ]);
    expect(s).toMatchObject({ kind: "increase", weightKg: null });
    expect(s.text).toContain("lastre");
  });

  it("calcula el volumen", () => {
    expect(sessionVolume([{ reps: 10, weightKg: 50 }, { reps: 8, weightKg: null }])).toBe(500);
  });
});

describe("parseWorkoutForm", () => {
  const day = ROUTINES.full_body_2.days[0]; // A: sentadilla, banca, jalón, …

  it("lee series con coma decimal e ignora las vacías", () => {
    const r = parseWorkoutForm(
      { "ex-0": "leg_press", "reps-0-0": "10", "kg-0-0": "100", "reps-0-1": "9", "kg-0-1": "102,5", "reps-1-0": "" },
      day,
    );
    expect(r).toEqual({
      ok: true,
      sets: [
        { slot: 0, exercise: "leg_press", setNo: 1, reps: 10, weightKg: 100 },
        { slot: 0, exercise: "leg_press", setNo: 2, reps: 9, weightKg: 102.5 },
      ],
    });
  });

  it("usa el ejercicio sugerido si no se eligió", () => {
    const r = parseWorkoutForm({ "reps-1-0": "8", "kg-1-0": "40" }, day);
    expect(r.ok && r.sets[0].exercise).toBe("bench_press");
  });

  it("rechaza ejercicios que no son de esa fila", () => {
    expect(parseWorkoutForm({ "ex-0": "bench_press", "reps-0-0": "8", "kg-0-0": "40" }, day).ok).toBe(false);
  });

  it("pide kg en ejercicios con peso, no en los de peso corporal", () => {
    expect(parseWorkoutForm({ "reps-1-0": "8" }, day)).toEqual({
      ok: false,
      error: "Press de banca con barra: completá los kg de la serie 1",
    });
    const r = parseWorkoutForm({ "ex-1": "pushup", "reps-1-0": "15" }, day);
    expect(r.ok && r.sets[0].weightKg).toBeNull();
  });

  it("valida repeticiones y exige al menos una serie", () => {
    expect(parseWorkoutForm({ "reps-1-0": "8,5", "kg-1-0": "40" }, day).ok).toBe(false);
    expect(parseWorkoutForm({ "kg-1-0": "40" }, day).ok).toBe(false); // kg precargado sin hacer la serie
    expect(parseWorkoutForm({}, day)).toEqual({ ok: false, error: "Anotá al menos una serie" });
  });
});
