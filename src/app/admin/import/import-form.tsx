"use client";

import { useActionState } from "react";
import { importStudents, type ImportState } from "./actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importStudents, {});
  return (
    <>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.problems && (
        <div className="error" role="alert">
          <p>Nothing was imported. Fix these rows and upload the file again:</p>
          <ul>{state.problems.map((p) => <li key={p.line}>Line {p.line}: {p.message}</li>)}</ul>
        </div>
      )}
      {state.imported !== undefined && (
        <p className="notice" role="status">
          Imported {state.imported} student{state.imported === 1 ? "" : "s"}. Skipped {state.skipped ?? 0} already on file.
        </p>
      )}
      <form action={action} className="card stack">
        <label>CSV file<input name="file" type="file" accept=".csv,text/csv" required /></label>
        <button type="submit" disabled={pending}>{pending ? "Checking…" : "Check and import"}</button>
      </form>
    </>
  );
}
