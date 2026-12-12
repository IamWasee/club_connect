import { describe, expect, it } from "vitest";

import { checkGrade, checkName, checkPhone, checkSection } from "./validation";

/**
 * The grade rule, case by case.
 *
 * This school has grades 9 to 12 and nothing else. Every rejection below is a
 * value somebody will actually type — a decimal from a half-remembered year,
 * a 13 from someone who has left, a letter from a mistyped field.
 */
describe("grade validation", () => {
  it("accepts every grade the school has", () => {
    for (const grade of ["9", "10", "11", "12"]) {
      const result = checkGrade(grade);
      expect(result.ok, `grade ${grade} should be accepted`).toBe(true);
      expect(result.ok && result.value).toBe(Number(grade));
    }
  });

  it("rejects a grade below 9", () => {
    for (const grade of ["8", "7", "1", "0"]) {
      const result = checkGrade(grade);
      expect(result.ok, `grade ${grade} should be rejected`).toBe(false);
      expect(!result.ok && result.message).toContain("9 to 12");
    }
  });

  it("rejects a grade above 12", () => {
    for (const grade of ["13", "14", "100"]) {
      const result = checkGrade(grade);
      expect(result.ok, `grade ${grade} should be rejected`).toBe(false);
      expect(!result.ok && result.message).toContain("9 to 12");
    }
  });

  it("rejects decimals, including ones that round into range", () => {
    for (const grade of ["9.5", "10.0", "11.9", "9,5"]) {
      const result = checkGrade(grade);
      expect(result.ok, `${grade} should be rejected`).toBe(false);
      expect(!result.ok && result.message).toContain("whole numbers");
    }
  });

  it("rejects letters and other non-numeric values", () => {
    for (const grade of ["nine", "A", "9a", "ten", "#", "--"]) {
      expect(checkGrade(grade).ok, `${grade} should be rejected`).toBe(false);
    }
  });

  it("rejects notation that Number() would happily accept", () => {
    // `Number("1e1")` is 10 and `Number(" 9 ")` is 9. Validating the raw
    // string rather than the parse is what catches these.
    for (const grade of ["1e1", "+9", "-9", "0x9"]) {
      expect(checkGrade(grade).ok, `${grade} should be rejected`).toBe(false);
    }
  });

  it("rejects an empty grade", () => {
    expect(checkGrade("").ok).toBe(false);
    expect(checkGrade("   ").ok).toBe(false);
  });

  it("tolerates surrounding whitespace on a real grade", () => {
    expect(checkGrade(" 10 ")).toEqual({ ok: true, value: 10 });
  });
});

describe("the other required fields", () => {
  it("requires a section and stores it uppercased", () => {
    expect(checkSection("a")).toEqual({ ok: true, value: "A" });
    expect(checkSection("10b")).toEqual({ ok: true, value: "10B" });
    expect(checkSection("").ok).toBe(false);
    expect(checkSection("  ").ok).toBe(false);
    expect(checkSection("A!").ok).toBe(false);
    expect(checkSection("far too long a section").ok).toBe(false);
  });

  it("accepts real phone shapes and refuses things that are not numbers", () => {
    expect(checkPhone("+880 1712 345678").ok).toBe(true);
    expect(checkPhone("(555) 123-4567").ok).toBe(true);
    expect(checkPhone("").ok).toBe(false);
    expect(checkPhone("call me").ok).toBe(false);
    expect(checkPhone("123").ok).toBe(false);
  });

  it("requires a name of a usable length", () => {
    expect(checkName("Ada Lovelace")).toEqual({ ok: true, value: "Ada Lovelace" });
    expect(checkName("A").ok).toBe(false);
    expect(checkName("").ok).toBe(false);
    expect(checkName("x".repeat(33)).ok).toBe(false);
  });
});

describe("sections depend on the class", () => {
  it("requires a section for classes 9 and 10", () => {
    expect(checkSection("", 9).ok).toBe(false);
    expect(checkSection("", 10).ok).toBe(false);
    expect(checkSection("A", 9)).toEqual({ ok: true, value: "A" });
  });

  it("accepts an empty section for classes 11 and 12", () => {
    // Not "missing" — there is nothing there to pick.
    expect(checkSection("", 11)).toEqual({ ok: true, value: "" });
    expect(checkSection("", 12)).toEqual({ ok: true, value: "" });
  });

  it("discards a section typed against a class that has none", () => {
    expect(checkSection("A", 11)).toEqual({ ok: true, value: "" });
    expect(checkSection("B", 12)).toEqual({ ok: true, value: "" });
  });

  it("still demands one when the class is not yet known", () => {
    expect(checkSection("", undefined).ok).toBe(false);
  });
});
