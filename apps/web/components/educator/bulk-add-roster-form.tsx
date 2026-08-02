"use client";

import { useState, useRef } from "react";
import { parseStudentCsv, type ParsedCsvRow, type CsvRowError } from "@/lib/csv";
import { bulkCreateStudents } from "@/app/(app)/educator/actions";
import { BulkImportResultsTable } from "@/components/educator/bulk-import-results-table";
import type { BulkImportResultRow } from "@ninjademy/types";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";
import { getBeltForLevel } from "@/lib/belts";

type Mode = "paste" | "upload";

export function BulkAddRosterForm({ classId }: { classId: string }) {
  const [mode, setMode] = useState<Mode>("paste");
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<ParsedCsvRow[] | null>(null);
  const [parseErrors, setParseErrors] = useState<CsvRowError[]>([]);
  const [results, setResults] = useState<BulkImportResultRow[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    setText(content);
    const { rows, errors } = parseStudentCsv(content);
    setParsed(rows);
    setParseErrors(errors);
  }

  function handlePreview() {
    const { rows, errors } = parseStudentCsv(text);
    setParsed(rows);
    setParseErrors(errors);
  }

  async function handleConfirm() {
    if (!parsed || parsed.length === 0) return;
    setSubmitting(true);
    const rows = await bulkCreateStudents(classId, parsed);
    setSubmitting(false);
    setResults(rows);
  }

  function reset() {
    setText("");
    setParsed(null);
    setParseErrors([]);
    setResults(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  if (results) {
    return (
      <div className="flex flex-col gap-4">
        <BulkImportResultsTable results={results} />
        <button
          type="button"
          onClick={reset}
          className="self-start px-4 py-2 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Add more students
        </button>
      </div>
    );
  }

  if (parsed) {
    return (
      <div className="flex flex-col gap-4 max-w-lg">
        <div>
          <p className="text-sm text-kid-text">
            {parsed.length} student{parsed.length === 1 ? "" : "s"} ready to add
            {parseErrors.length > 0 &&
              `, ${parseErrors.length} row${parseErrors.length === 1 ? "" : "s"} skipped`}
            .
          </p>
          {parseErrors.length > 0 && (
            <ul className="mt-2 text-xs text-error flex flex-col gap-0.5">
              {parseErrors.map((e) => (
                <li key={e.line}>
                  Line {e.line}: {e.message}
                </li>
              ))}
            </ul>
          )}
        </div>
        {parsed.length > 0 && (
          <div className="max-h-64 overflow-y-auto rounded-lg" style={{ border: "1px solid var(--kid-border)" }}>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-kid-text-tertiary border-b" style={{ borderColor: "var(--kid-border)" }}>
                  <th className="text-left px-3 py-2 font-normal">Name</th>
                  <th className="text-left px-3 py-2 font-normal">Recovery email</th>
                  {SUBJECTS.map((subject) => (
                    <th
                      key={subject}
                      className="text-left px-3 py-2 font-normal"
                      title={SUBJECT_CONFIG[subject].label}
                    >
                      {SUBJECT_CONFIG[subject].label[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parsed.map((row, i) => (
                  <tr key={i} className="border-b last:border-0" style={{ borderColor: "var(--kid-border)" }}>
                    <td className="px-3 py-2 text-kid-text">{row.name}</td>
                    <td className="px-3 py-2 text-kid-text-tertiary">{row.recoveryEmail ?? "—"}</td>
                    {SUBJECTS.map((subject) => {
                      const level = row.startingLevels?.[subject];
                      const belt = level ? getBeltForLevel(level) : null;
                      return (
                        <td key={subject} className="px-3 py-2 text-kid-text-tertiary">
                          {belt ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className="inline-block w-2 h-2 rounded-full shrink-0"
                                style={{ background: belt.swatch ?? belt.hex }}
                              />
                              {belt.name}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setParsed(null)}
            disabled={submitting}
            className="px-4 py-2 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Back
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting || parsed.length === 0}
            className="px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
          >
            {submitting ? "Creating…" : `Create ${parsed.length} account${parsed.length === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 max-w-lg">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setMode("paste")}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
            mode === "paste" ? "bg-brand-400/14 text-brand-400" : "bg-kid-surface-sunken text-kid-text-tertiary"
          }`}
        >
          Paste names
        </button>
        <button
          type="button"
          onClick={() => setMode("upload")}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
            mode === "upload" ? "bg-brand-400/14 text-brand-400" : "bg-kid-surface-sunken text-kid-text-tertiary"
          }`}
        >
          Upload CSV
        </button>
      </div>

      {mode === "paste" ? (
        <div className="flex flex-col gap-1">
          <textarea
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"Ava Chen\nLiam Ortiz,parent@example.com,,,,,Green Belt"}
            className="px-4 py-3 rounded-2xl bg-kid-surface-sunken border-none text-sm text-kid-text placeholder:text-kid-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 font-mono"
          />
          <span className="text-[11px] text-kid-text-tertiary">
            One student per line: name, recovery email, then a starting belt per subject (math,
            reading, science, writing, coding) — all but name are optional. No commas in names.
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFile}
            className="text-sm text-kid-text-tertiary file:mr-3 file:px-3 file:py-1.5 file:rounded-full file:border-none file:bg-brand-400/14 file:text-brand-400 file:text-xs file:font-semibold"
          />
          <span className="text-[11px] text-kid-text-tertiary">
            Columns: name, recovery_email, then a starting belt per subject (math, reading,
            science, writing, coding) — all but name are optional. No commas in names.
          </span>
        </div>
      )}

      <button
        type="button"
        onClick={handlePreview}
        disabled={!text.trim()}
        className="self-start px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Preview
      </button>
    </div>
  );
}
