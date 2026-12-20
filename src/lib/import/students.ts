// Bulk student import, validated before anything touches the database.
//
// Review finding TL-130: the CSV import was rewritten twice because bad rows were only found
// after they had been half-inserted. Here every row is checked first, each problem is reported
// with its line number, and only clean rows are offered for import.

import { CsvError, parseCsv } from "./csv.ts";

export const MAX_IMPORT_ROWS = 500;

export type StudentInput = { firstName: string; lastName: string; grade: number; parentEmail: string | null };
export type RowProblem = { line: number; message: string };
export type ImportCheck = { ready: StudentInput[]; problems: RowProblem[]; skippedDuplicates: number };

const HEADERS: Record<keyof StudentInput, string[]> = {
  firstName: ["first_name", "first name", "firstname", "first"],
  lastName: ["last_name", "last name", "lastname", "last", "surname"],
  grade: ["grade", "grade level"],
  parentEmail: ["parent_email", "parent email", "guardian email", "email"],
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function studentKey(s: Pick<StudentInput, "firstName" | "lastName" | "grade">): string {
  return `${s.firstName.trim().toLowerCase()}|${s.lastName.trim().toLowerCase()}|${s.grade}`;
}

function findColumns(header: string[]): Record<keyof StudentInput, number> | RowProblem {
  const normalized = header.map((h) => h.trim().toLowerCase());
  const columns = {} as Record<keyof StudentInput, number>;
  for (const [key, names] of Object.entries(HEADERS) as [keyof StudentInput, string[]][]) {
    const index = normalized.findIndex((h) => names.includes(h));
    if (index === -1 && key !== "parentEmail") {
      return { line: 1, message: `missing a "${names[0]}" column` };
    }
    columns[key] = index;
  }
  return columns;
}

/**
 * Checks a CSV export against the rules the database enforces.
 * `existing` holds keys of students already in the center, so re-importing the same file is safe.
 */
export function checkStudentImport(csvText: string, existing: ReadonlySet<string> = new Set()): ImportCheck {
  let rows: string[][];
  try {
    rows = parseCsv(csvText);
  } catch (error) {
    const message = error instanceof CsvError ? error.message : "the file could not be read as CSV";
    return { ready: [], problems: [{ line: 1, message }], skippedDuplicates: 0 };
  }
  if (rows.length < 2) return { ready: [], problems: [{ line: 1, message: "the file has no student rows" }], skippedDuplicates: 0 };
  if (rows.length - 1 > MAX_IMPORT_ROWS) {
    return { ready: [], problems: [{ line: 1, message: `import at most ${MAX_IMPORT_ROWS} students at a time` }], skippedDuplicates: 0 };
  }

  const columns = findColumns(rows[0] ?? []);
  if ("message" in columns) return { ready: [], problems: [columns], skippedDuplicates: 0 };

  const ready: StudentInput[] = [];
  const problems: RowProblem[] = [];
  const seen = new Set<string>();
  let skippedDuplicates = 0;

  rows.slice(1).forEach((cells, index) => {
    const line = index + 2;
    const cell = (i: number) => (i >= 0 ? (cells[i] ?? "").trim() : "");
    const firstName = cell(columns.firstName);
    const lastName = cell(columns.lastName);
    const gradeText = cell(columns.grade).replace(/(st|nd|rd|th)$/i, "");
    const parentEmail = cell(columns.parentEmail).toLowerCase() || null;
    const grade = Number(gradeText);

    const rowProblems: string[] = [];
    if (!firstName || firstName.length > 80) rowProblems.push("first name is missing or longer than 80 characters");
    if (!lastName || lastName.length > 80) rowProblems.push("last name is missing or longer than 80 characters");
    if (!/^\d{1,2}$/.test(gradeText) || grade < 1 || grade > 12) rowProblems.push(`grade must be a number from 1 to 12 (got "${cell(columns.grade)}")`);
    if (parentEmail && !EMAIL.test(parentEmail)) rowProblems.push(`"${parentEmail}" is not an email address`);
    if (rowProblems.length > 0) {
      problems.push({ line, message: rowProblems.join("; ") });
      return;
    }

    const student = { firstName, lastName, grade, parentEmail };
    const key = studentKey(student);
    if (seen.has(key)) {
      problems.push({ line, message: `${firstName} ${lastName} (grade ${grade}) appears twice in this file` });
      return;
    }
    seen.add(key);
    if (existing.has(key)) {
      skippedDuplicates += 1;
      return;
    }
    ready.push(student);
  });

  return { ready, problems, skippedDuplicates };
}
