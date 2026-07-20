import { describe, it, expect } from "vitest";
import { parseStudentCsv } from "@/lib/csv";

describe("parseStudentCsv", () => {
  it("parses name-only lines", () => {
    const { rows, errors } = parseStudentCsv("Ava Chen\nLiam Ortiz");
    expect(errors).toEqual([]);
    expect(rows).toEqual([{ name: "Ava Chen" }, { name: "Liam Ortiz" }]);
  });

  it("parses name + recovery email", () => {
    const { rows } = parseStudentCsv("Liam Ortiz, parent@example.com");
    expect(rows).toEqual([{ name: "Liam Ortiz", recoveryEmail: "parent@example.com" }]);
  });

  it("skips a recognized header row", () => {
    const { rows } = parseStudentCsv("name,recovery_email\nAva Chen,");
    expect(rows).toEqual([{ name: "Ava Chen" }]);
  });

  it("skips blank lines", () => {
    const { rows } = parseStudentCsv("Ava Chen\n\n\nLiam Ortiz\n");
    expect(rows).toHaveLength(2);
  });

  it("handles CRLF line endings", () => {
    const { rows } = parseStudentCsv("Ava Chen\r\nLiam Ortiz\r\n");
    expect(rows).toHaveLength(2);
  });

  it("reports a missing-name error without throwing", () => {
    const { rows, errors } = parseStudentCsv(", parent@example.com");
    expect(rows).toEqual([]);
    expect(errors).toEqual([{ line: 1, message: "Missing name" }]);
  });

  it("reports an invalid-email error and does not include the row", () => {
    const { rows, errors } = parseStudentCsv("Ava Chen, not-an-email");
    expect(rows).toEqual([]);
    expect(errors[0]?.message).toContain("doesn't look like an email");
  });

  it("continues parsing later valid lines after an error", () => {
    const { rows, errors } = parseStudentCsv(", bad@x.com\nLiam Ortiz");
    expect(errors).toHaveLength(1);
    expect(rows).toEqual([{ name: "Liam Ortiz" }]);
  });

  // Known, documented limitation — embedded commas in a name are not
  // supported (see the comment in lib/csv.ts). This test pins the current
  // behavior so a future change to it is deliberate, not accidental, and
  // the UI copy warning about this stays accurate. The comma splits the
  // name into two pieces; the second piece then fails the email-format
  // check, so the row surfaces as a parse error rather than being silently
  // mis-imported.
  it("does not support commas embedded in a name (documented limitation)", () => {
    const { rows, errors } = parseStudentCsv('"Smith, John"');
    expect(rows).toEqual([]);
    expect(errors[0]?.message).toContain("doesn't look like an email");
  });

  it("parses per-subject starting belts into levels, in subject order", () => {
    const { rows, errors } = parseStudentCsv("Ava Chen,,White Belt,Yellow Belt,,,");
    expect(errors).toEqual([]);
    expect(rows).toEqual([{ name: "Ava Chen", startingLevels: { math: 1, reading: 11 } }]);
  });

  it("omits startingLevels entirely when no belt cell is set", () => {
    const { rows } = parseStudentCsv("Liam Ortiz,parent@example.com");
    expect(rows).toEqual([{ name: "Liam Ortiz", recoveryEmail: "parent@example.com" }]);
  });

  it("matches belt names case-insensitively", () => {
    const { rows, errors } = parseStudentCsv("Ava Chen,,,,green belt,,");
    expect(errors).toEqual([]);
    expect(rows).toEqual([{ name: "Ava Chen", startingLevels: { science: 31 } }]);
  });

  it("reports an invalid belt name and excludes the row, naming the subject", () => {
    const { rows, errors } = parseStudentCsv("Ava Chen,,Not A Belt");
    expect(rows).toEqual([]);
    expect(errors[0]?.message).toBe('"Not A Belt" is not a valid belt for Math');
  });

  it("sets a starting belt for coding, the last column", () => {
    const { rows } = parseStudentCsv("Liam Ortiz,,,,,,Green Belt");
    expect(rows).toEqual([{ name: "Liam Ortiz", startingLevels: { coding: 31 } }]);
  });
});
