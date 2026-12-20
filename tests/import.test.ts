import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CsvError, parseCsv } from "../src/lib/import/csv.ts";
import { MAX_IMPORT_ROWS, checkStudentImport, studentKey } from "../src/lib/import/students.ts";

describe("CSV reader", () => {
  it("handles quotes, commas and line breaks inside quotes, CRLF and the Excel BOM", () => {
    const text = '\uFEFFfirst,notes\r\n"Mia","likes ""word problems"", and maps"\r\n"Noah","line one\nline two"\r\n';
    assert.deepEqual(parseCsv(text), [
      ["first", "notes"],
      ["Mia", 'likes "word problems", and maps'],
      ["Noah", "line one\nline two"],
    ]);
  });

  it("ignores blank lines and a missing final newline", () => {
    assert.deepEqual(parseCsv("a,b\n\n1,2"), [["a", "b"], ["1", "2"]]);
  });

  it("reports broken quoting instead of guessing", () => {
    assert.throws(() => parseCsv('a\n"unclosed'), CsvError);
    assert.throws(() => parseCsv('a\nab"c'), CsvError);
  });
});

describe("student import check", () => {
  const header = "First Name,Last Name,Grade,Parent Email\n";

  it("accepts clean rows and common header spellings", () => {
    const result = checkStudentImport(`${header}Mia,Lopez,5th,PARENT.ONE@example.com\nNoah,Kim,7,`);
    assert.deepEqual(result.problems, []);
    assert.deepEqual(result.ready, [
      { firstName: "Mia", lastName: "Lopez", grade: 5, parentEmail: "parent.one@example.com" },
      { firstName: "Noah", lastName: "Kim", grade: 7, parentEmail: null },
    ]);
  });

  it("reports every problem with its line number and imports nothing from a bad row", () => {
    const result = checkStudentImport(`${header}Mia,Lopez,5,\n,Kim,13,not-an-email\nAva,Shah,six,`);
    assert.equal(result.ready.length, 1);
    assert.deepEqual(result.problems.map((p) => p.line), [3, 4]);
    assert.match(result.problems[0]?.message ?? "", /first name is missing/);
    assert.match(result.problems[0]?.message ?? "", /grade must be a number from 1 to 12/);
    assert.match(result.problems[0]?.message ?? "", /not an email address/);
  });

  it("catches duplicates within the file", () => {
    const result = checkStudentImport(`${header}Mia,Lopez,5,\nmia,LOPEZ,5,`);
    assert.equal(result.ready.length, 1);
    assert.match(result.problems[0]?.message ?? "", /appears twice/);
  });

  it("skips students who already exist, so re-running an import is safe", () => {
    const existing = new Set([studentKey({ firstName: "Mia", lastName: "Lopez", grade: 5 })]);
    const result = checkStudentImport(`${header}Mia,Lopez,5,\nNoah,Kim,7,`, existing);
    assert.equal(result.skippedDuplicates, 1);
    assert.deepEqual(result.ready.map((s) => s.firstName), ["Noah"]);
  });

  it("refuses files without the required columns or with too many rows", () => {
    assert.match(checkStudentImport("Name,Grade\nMia,5").problems[0]?.message ?? "", /missing a "first_name" column/);
    const big = header + "A,B,5,\n".repeat(MAX_IMPORT_ROWS + 1);
    assert.match(checkStudentImport(big).problems[0]?.message ?? "", /at most 500/);
    assert.match(checkStudentImport(header).problems[0]?.message ?? "", /no student rows/);
  });
});
