// Minimal hand-rolled parser for the student-roster bulk-import format:
// "name,recovery_email" per line, recovery_email optional, optional header
// row. Deliberately does not support quoted fields or embedded commas in the
// name column — a real CSV escape hatch would need a parsing library, and
// this project avoids adding one for a two-column format. A name containing
// a comma should be re-typed without it via the manual paste form (same
// parser, different entry surface).

export interface ParsedCsvRow {
  name: string;
  recoveryEmail?: string;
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
    const commaIndex = line.indexOf(",");
    const rawName = commaIndex === -1 ? line : line.slice(0, commaIndex);
    const rawEmail = commaIndex === -1 ? "" : line.slice(commaIndex + 1);
    const name = rawName.trim();
    const recoveryEmail = rawEmail.trim();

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

    rows.push(recoveryEmail ? { name, recoveryEmail } : { name });
  });

  if (rows.length >= MAX_BULK_IMPORT_ROWS) {
    errors.push({
      line: lines.length,
      message: `Only the first ${MAX_BULK_IMPORT_ROWS} students were kept — split larger rosters into multiple imports.`,
    });
  }

  return { rows, errors };
}
