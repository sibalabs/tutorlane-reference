"use server";

import { revalidatePath } from "next/cache";
import { checkStudentImport, studentKey, type RowProblem } from "@/lib/import/students";
import { supabaseServer } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/viewer";

const MAX_BYTES = 512 * 1024;

export type ImportState = { error?: string; imported?: number; skipped?: number; problems?: RowProblem[] };

// The result goes back in the action's response, not the URL: row problems can quote names and
// email addresses from the file, which must not end up in browser history or server logs.
export async function importStudents(_previous: ImportState, form: FormData): Promise<ImportState> {
  await requireStaff("center_admin");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV file first." };
  if (file.size > MAX_BYTES) return { error: "That file is larger than 512 KB. Split it into smaller files." };

  const supabase = await supabaseServer();
  const { data: existing, error: readError } = await supabase.from("students").select("first_name, last_name, grade");
  if (readError) return { error: "Could not read the current student list. Nothing was imported." };
  const known = new Set(existing.map((s) => studentKey({ firstName: s.first_name, lastName: s.last_name, grade: s.grade })));

  // Check everything first. If any row has a problem, nothing is imported and every problem is listed.
  const check = checkStudentImport(await file.text(), known);
  if (check.problems.length > 0) return { problems: check.problems.slice(0, 50) };
  if (check.ready.length === 0) return { imported: 0, skipped: check.skippedDuplicates };

  // One insert for the whole file: it all goes in, or none of it does.
  const { error } = await supabase.from("students").insert(
    check.ready.map((s) => ({ first_name: s.firstName, last_name: s.lastName, grade: s.grade, parent_email: s.parentEmail })),
  );
  if (error) {
    return { error: "The database refused the import, so nothing was added. Someone may have added one of these students meanwhile; try again." };
  }
  revalidatePath("/students");
  return { imported: check.ready.length, skipped: check.skippedDuplicates };
}
