import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

// Review finding S-04: password reset links never expired. The fix is a Supabase Auth setting,
// so this test keeps the setting from being loosened by accident.
const toml = readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8");
const setting = (name: string) => {
  const match = new RegExp(`^${name}\\s*=\\s*(.+)$`, "m").exec(toml);
  assert.ok(match?.[1], `${name} is set in supabase/config.toml`);
  return match[1].trim().replace(/^"|"$/g, "");
};

describe("Supabase Auth settings", () => {
  it("email links (password reset, sign-in) expire within an hour", () => {
    assert.ok(Number(setting("otp_expiry")) <= 3600);
  });

  it("passwords are at least 12 characters and changing one needs a recent sign-in", () => {
    assert.ok(Number(setting("minimum_password_length")) >= 12);
    assert.equal(setting("secure_password_change"), "true");
  });

  it("refresh tokens rotate, so a stolen one stops working", () => {
    assert.equal(setting("enable_refresh_token_rotation"), "true");
  });
});
