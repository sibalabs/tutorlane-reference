// One report model for every center.
//
// Review finding TL-118: the parent PDF report was built three times, once per center, and
// each copy drifted. Here there is one model and one template; a center changes only its
// name and brand color. Adding a center adds data, not code.

export type ReportInput = {
  center: { name: string; brandColor: string };
  student: { firstName: string; lastName: string; grade: number };
  periodLabel: string;
  notes: { body: string; createdAt: string; authorName: string }[];
  generatedAt: Date;
};

export type ReportModel = {
  title: string;
  centerName: string;
  brandColor: { r: number; g: number; b: number };
  studentName: string;
  gradeLabel: string;
  periodLabel: string;
  generatedOn: string;
  sessionsNoted: number;
  entries: { date: string; author: string; text: string }[];
};

const MAX_ENTRIES = 12;
const MAX_ENTRY_CHARS = 600;

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!match) throw new Error(`brand color must look like #1f5aa6, got "${hex}"`);
  const channel = (part: string | undefined) => parseInt(part ?? "0", 16) / 255;
  return { r: channel(match[1]), g: channel(match[2]), b: channel(match[3]) };
}

export function ordinalGrade(grade: number): string {
  if (!Number.isInteger(grade) || grade < 1 || grade > 12) throw new Error(`grade must be 1 to 12, got ${grade}`);
  const suffix = grade === 1 ? "st" : grade === 2 ? "nd" : grade === 3 ? "rd" : "th";
  return `${grade}${suffix} grade`;
}

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Builds the report from notes. Newest first, capped so a report stays one or two pages. */
export function buildReportModel(input: ReportInput): ReportModel {
  const periodLabel = input.periodLabel.trim();
  if (!periodLabel) throw new Error("a report needs a period, for example \"Fall 2026\"");

  const sorted = [...input.notes]
    .filter((note) => note.body.trim().length > 0)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return {
    title: `${periodLabel} progress report`,
    centerName: input.center.name,
    brandColor: hexToRgb(input.center.brandColor),
    studentName: `${input.student.firstName} ${input.student.lastName}`,
    gradeLabel: ordinalGrade(input.student.grade),
    periodLabel,
    generatedOn: dateFormat.format(input.generatedAt),
    sessionsNoted: sorted.length,
    entries: sorted.slice(0, MAX_ENTRIES).map((note) => ({
      date: dateFormat.format(new Date(note.createdAt)),
      author: note.authorName,
      text: note.body.length > MAX_ENTRY_CHARS ? `${note.body.slice(0, MAX_ENTRY_CHARS - 1).trimEnd()}…` : note.body,
    })),
  };
}
