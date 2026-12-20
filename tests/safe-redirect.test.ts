import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { INVITE_TOKEN, safeNextPath } from "../src/lib/safe-redirect.ts";

describe("redirect after sign-in", () => {
  it("keeps same-site paths", () => {
    assert.equal(safeNextPath("/students/123?tab=notes"), "/students/123?tab=notes");
    assert.equal(safeNextPath("/invite/abc"), "/invite/abc");
  });

  it("refuses anything that could leave the site", () => {
    for (const next of ["https://evil.example", "//evil.example/x", "/\\evil.example", "javascript:alert(1)", "", null, undefined]) {
      assert.equal(safeNextPath(next), "/students", String(next));
    }
  });
});

describe("invite token format", () => {
  it("accepts only the 64-character hex tokens the database issues", () => {
    assert.ok(INVITE_TOKEN.test("a".repeat(64)));
    assert.ok(!INVITE_TOKEN.test("a".repeat(63)));
    assert.ok(!INVITE_TOKEN.test("A".repeat(64)));
    assert.ok(!INVITE_TOKEN.test(`${"a".repeat(64)}/../x`));
  });
});
