import { describe, expect, it } from "vitest";
import { addDays, dayLabel, isIsoDay, todayIn } from "./date";

describe("date", () => {
  it("todayIn respeta la zona horaria", () => {
    // 02:00 UTC del 4/12 todavía es 3/12 en Buenos Aires (UTC-3).
    const now = new Date("2026-12-04T02:00:00Z");
    expect(todayIn("America/Argentina/Buenos_Aires", now)).toBe("2026-12-03");
    expect(todayIn("UTC", now)).toBe("2026-12-04");
  });
  it("addDays cruza meses y años", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("dayLabel", () => {
    expect(dayLabel("2026-12-04", "2026-12-04")).toBe("Hoy");
    expect(dayLabel("2026-12-03", "2026-12-04")).toBe("Ayer");
    expect(dayLabel("2026-12-01", "2026-12-04")).toBe("martes, 1 de diciembre");
  });
  it("isIsoDay", () => {
    expect(isIsoDay("2026-12-04")).toBe(true);
    expect(isIsoDay("2026-13-40")).toBe(false);
    expect(isIsoDay("hoy")).toBe(false);
  });
});
