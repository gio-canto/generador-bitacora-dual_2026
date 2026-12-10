import { describe, expect, it } from "vitest";
import {classifyReason} from "../src/services/reason-classifier.js";
import reasons from "../src/data/non-working-reasons.json";

describe("catálogo de motivos frecuentes de Sin labores", () => {
  it("es fácil de editar y no contiene datos inválidos", () => {
    expect(Array.isArray(reasons)).toBe(true);
    expect(reasons.length).toBeGreaterThan(15);
    const ids = new Set();
    for (const reason of reasons) {
      expect(["code","id","label","text","keywords"].every(key =>
        Object.hasOwn(reason,key))).toBe(true);
      expect(Array.isArray(reason.keywords)).toBe(true);
      expect(reason.id).toMatch(/^[a-z0-9_]+$/);
      expect(reason.code).toBeGreaterThan(0);
      expect(reason.code).toBeLessThan(63);
      expect(ids.has(reason.id)).toBe(false);
      ids.add(reason.id);
      expect(reason.label.trim().length).toBeGreaterThan(1);
      expect(reason.text.trim().split(/\s+/).length).toBeGreaterThanOrEqual(4);
    }
  });

  it("incluye cierres de empresa y descansos no necesariamente escolares", () => {
    const ids = reasons.map(({ id }) => id);
    expect(ids).toEqual(expect.arrayContaining([
      "facility_maintenance",
      "labor_stoppage",
      "natural_disaster",
      "hurricane",
      "earthquake",
      "company_event",
      "work_calendar_rest",
      "collective_agreement_rest",
      "collective_vacation",
      "statutory_labor_holiday",
    ]));
  });
});

it("reconoce que la empresa salió de vacaciones sin cambiar su código",()=>{
  expect(classifyReason("sin_labores","La empresa salió de vacaciones")).toMatchObject({id:"collective_vacation",code:17});
  expect(classifyReason("falta","La empresa salió de vacaciones")?.id).not.toBe("collective_vacation");
});
