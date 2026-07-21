// Minimal hand-rolled parser for the student-roster bulk-import format:
// "name,recovery_email,math,reading,science,writing,coding" per line —
// recovery_email and the 5 per-subject starting-belt columns are all
// optional, as is a header row. Deliberately does not support quoted fields
// or embedded commas in the name column — a real CSV escape hatch would need
// a parsing library, and this project avoids adding one. A name containing a
// comma should be re-typed without it via the manual paste form (same
// parser, different entry surface) — otherwise the comma shifts every
// column after it, including the belt columns.

import { SUBJECTS } from "@/lib/subject-config";
import { beltIndexForName, levelForBeltIndex } from "@/lib/belts";
import type { Subject } from "@ninjademy/types";

export interface ParsedCsvRow {
  name: string;
  recoveryEmail?: string;
  startingLevels?: Partial<Record<Subject, number>>;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface CsvRowError {
  line: number;
  message: string;
}

export interface CsvParseResult {
  rows: ParsedCsvRow[];
  errors: CsvRowError[];
}

// Bulk import does one sequential admin.auth.admin.createUser call per row —
// cap the batch so a pasted/uploaded file can't drive unbounded Supabase
// auth calls in a single request. Enforced again server-side in
// bulkCreateStudents, which is the authoritative boundary.
export const MAX_BULK_IMPORT_ROWS = 200;

export function parseStudentCsv(text: string): CsvParseResult {
  const lines = text.split(/\r\n|\r|\n/);
  const rows: ParsedCsvRow[] = [];
  const errors: CsvRowError[] = [];

  lines.forEach((rawLine, index) => {
    if (rows.length >= MAX_BULK_IMPORT_ROWS) return;
    const line = rawLine.trim();
    if (!line) return;

    const lineNumber = index + 1;
    const cells = line.split(",").map((c) => c.trim());
    const name = cells[0] ?? "";
    const recoveryEmail = cells[1] ?? "";

    // Optional header row: "name" (any case) as the first cell of line 1.
    if (lineNumber === 1 && name.toLowerCase() === "name") return;

    if (!name) {
      errors.push({ line: lineNumber, message: "Missing name" });
      return;
    }
    if (recoveryEmail && !recoveryEmail.includes("@")) {
      errors.push({ line: lineNumber, message: `"${recoveryEmail}" doesn't look like an email` });
      return;
    }

    const startingLevels: Partial<Record<Subject, number>> = {};
    let beltError: string | null = null;
    SUBJECTS.forEach((subject, i) => {
      const cell = cells[2 + i] ?? "";
      if (!cell) return;
      const beltIndex = beltIndexForName(cell);
      if (beltIndex === undefined) {
        beltError = `"${cell}" is not a valid belt for ${capitalize(subject)}`;
        return;
      }
      startingLevels[subject] = levelForBeltIndex(beltIndex);
    });
    if (beltError) {
      errors.push({ line: lineNumber, message: beltError });
      return;
    }

    rows.push({
      name,
      ...(recoveryEmail ? { recoveryEmail } : {}),
      ...(Object.keys(startingLevels).length ? { startingLevels } : {}),
    });
  });

  if (rows.length >= MAX_BULK_IMPORT_ROWS) {
    errors.push({
      line: lines.length,
      message: `Only the first ${MAX_BULK_IMPORT_ROWS} students were kept — split larger rosters into multiple imports.`,
    });
  }

  return { rows, errors };
}
