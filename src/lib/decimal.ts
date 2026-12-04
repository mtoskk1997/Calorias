import { z } from "zod";

/** Acepta coma decimal ("79,6") además de punto, y vacío como "sin valor". */
export function normalizeDecimal(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const t = v.trim().replace(",", ".");
  return t === "" ? undefined : t;
}

/** Número que acepta coma decimal. */
export const decimal = (message: string) => z.preprocess(normalizeDecimal, z.coerce.number({ message }));
