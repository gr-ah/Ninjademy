"use client";

import type { BulkImportResultRow } from "@ninjademy/types";

// name comes from the educator's CSV/paste input — prefix a leading
// =/+/-/@ with a single quote so spreadsheet apps (Excel/Sheets) render it
// as text instead of evaluating it as a formula on open.
function escapeCsvCell(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

// Plaintext temp passwords are never persisted server-side after this
// response — this client-side export is the only chance to hand them off in
// bulk, so build the CSV by hand rather than pulling in a library for it.
function downloadCredentials(results: BulkImportResultRow[]) {
  const successRows = results.filter((r) => r.status === "success");
  const lines = [
    "name,username,temporary_password",
    ...successRows.map((r) => `${escapeCsvCell(r.name)},${r.username ?? ""},${r.temporaryPassword ?? ""}`),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "student-credentials.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function BulkImportResultsTable({ results }: { results: BulkImportResultRow[] }) {
  const successCount = results.filter((r) => r.status === "success").length;
  const errorCount = results.length - successCount;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-kid-text">
        {successCount} account{successCount === 1 ? "" : "s"} created
        {errorCount > 0 && `, ${errorCount} failed`}.
      </p>
      <div className="max-h-96 overflow-y-auto rounded-lg" style={{ border: "1px solid var(--kid-border)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-kid-text-tertiary border-b" style={{ borderColor: "var(--kid-border)" }}>
              <th className="text-left px-3 py-2 font-normal">Name</th>
              <th className="text-left px-3 py-2 font-normal">Username</th>
              <th className="text-left px-3 py-2 font-normal">Temporary password</th>
              <th className="text-left px-3 py-2 font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {results.map((row) => (
              <tr key={row.rowIndex} className="border-b last:border-0" style={{ borderColor: "var(--kid-border)" }}>
                <td className="px-3 py-2 text-kid-text">{row.name}</td>
                <td className="px-3 py-2 text-kid-text-tertiary font-mono">{row.username ?? "—"}</td>
                <td className="px-3 py-2 text-kid-text-tertiary font-mono">{row.temporaryPassword ?? "—"}</td>
                <td className="px-3 py-2">
                  {row.status === "success" ? (
                    <span className="text-brand-400 text-xs font-semibold">Created</span>
                  ) : (
                    <span className="text-error text-xs" title={row.error}>
                      {row.error ?? "Failed"}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {successCount > 0 && (
        <button
          type="button"
          onClick={() => downloadCredentials(results)}
          className="self-start px-4 py-2 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Download credentials (CSV)
        </button>
      )}
    </div>
  );
}
