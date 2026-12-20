import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PDFDocument } from "pdf-lib";
import { buildReportModel, hexToRgb, ordinalGrade, type ReportInput } from "../src/lib/reports/model.ts";
import { renderReportPdf, toWinAnsi } from "../src/lib/reports/pdf.ts";
import { isUuid, reportPath } from "../src/lib/reports/paths.ts";

const base: ReportInput = {
  center: { name: "Maple Learning Center", brandColor: "#1f5aa6" },
  student: { firstName: "Mia", lastName: "Lopez", grade: 5 },
  periodLabel: "Fall 2026",
  generatedAt: new Date("2026-12-18T15:00:00Z"),
  notes: [
    { body: "Fractions: solid.", createdAt: "2026-10-02T17:00:00Z", authorName: "Tess Tutor" },
    { body: "Decimals started.", createdAt: "2026-11-20T17:00:00Z", authorName: "Tess Tutor" },
    { body: "   ", createdAt: "2026-11-21T17:00:00Z", authorName: "Tess Tutor" },
  ],
};

describe("report model", () => {
  it("lists notes newest first and drops empty ones", () => {
    const model = buildReportModel(base);
    assert.deepEqual(model.entries.map((e) => e.text), ["Decimals started.", "Fractions: solid."]);
    assert.equal(model.sessionsNoted, 2);
    assert.equal(model.title, "Fall 2026 progress report");
    assert.equal(model.gradeLabel, "5th grade");
  });

  it("uses each center's own name and color from one template", () => {
    const riverside = buildReportModel({ ...base, center: { name: "Riverside Tutoring", brandColor: "#0b7a4b" } });
    assert.equal(riverside.centerName, "Riverside Tutoring");
    assert.deepEqual(riverside.brandColor, hexToRgb("#0b7a4b"));
  });

  it("caps long notes and long periods so the report stays short", () => {
    const notes = Array.from({ length: 30 }, (_, i) => ({
      body: "x".repeat(900), createdAt: new Date(Date.UTC(2026, 9, i + 1)).toISOString(), authorName: "Tess Tutor",
    }));
    const model = buildReportModel({ ...base, notes });
    assert.equal(model.entries.length, 12);
    assert.ok(model.entries.every((e) => e.text.length <= 600));
  });

  it("refuses bad input instead of printing a broken report", () => {
    assert.throws(() => buildReportModel({ ...base, periodLabel: " " }), /needs a period/);
    assert.throws(() => hexToRgb("blue"), /brand color/);
    assert.throws(() => ordinalGrade(13), /grade must be 1 to 12/);
    assert.equal(ordinalGrade(1), "1st grade");
    assert.equal(ordinalGrade(3), "3rd grade");
  });
});

describe("report PDF", () => {
  it("renders a valid PDF that reopens with the right title", async () => {
    const bytes = await renderReportPdf(buildReportModel(base));
    assert.equal(Buffer.from(bytes.subarray(0, 5)).toString(), "%PDF-");
    const reopened = await PDFDocument.load(bytes);
    assert.equal(reopened.getTitle(), "Mia Lopez: Fall 2026 progress report");
    assert.equal(reopened.getPageCount(), 1);
  });

  it("adds pages instead of running off the bottom", async () => {
    const notes = Array.from({ length: 12 }, (_, i) => ({
      body: "A long session note. ".repeat(28), createdAt: new Date(Date.UTC(2026, 9, i + 1)).toISOString(), authorName: "Tess Tutor",
    }));
    const reopened = await PDFDocument.load(await renderReportPdf(buildReportModel({ ...base, notes })));
    assert.ok(reopened.getPageCount() >= 2);
  });

  it("survives characters the standard PDF fonts cannot draw", async () => {
    assert.equal(toWinAnsi("“Great” work — 100% ✓"), "\"Great\" work - 100% ?");
    const notes = [{ body: "Emoji 🎉 and 中文 in a note", createdAt: "2026-11-01T00:00:00Z", authorName: "Tess Tutor" }];
    await assert.doesNotReject(renderReportPdf(buildReportModel({ ...base, notes })));
  });
});

describe("report storage paths", () => {
  const center = "aaaaaaaa-0000-4000-8000-000000000000";
  const student = "51000000-0000-4000-8000-000000000001";
  const report = "a2000000-0000-4000-8000-000000000001";

  it("puts every file under its center and student", () => {
    assert.equal(reportPath(center, student, report), `${center}/${student}/${report}.pdf`);
  });

  it("rejects anything that is not a UUID, so a path cannot escape its folder", () => {
    assert.throws(() => reportPath("../other", student, report), /centerId must be a UUID/);
    assert.throws(() => reportPath(center, student, "x/../../y"), /reportId must be a UUID/);
    assert.equal(isUuid("not-a-uuid"), false);
  });
});
