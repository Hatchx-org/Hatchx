import assert from "node:assert/strict";
import test from "node:test";
import { parseGuestCheckIn } from "./guest-check-in.ts";

function submission() {
  const form = new FormData();
  form.set("code", "ABCD2345");
  form.set("name", "  Example   Student ");
  form.set("grade", "10");
  form.set("osis", "012345678");
  return form;
}

test("guest check-in preserves leading OSIS zeros and accepts an optional SO number", () => {
  const form = submission();
  const expected = { p_code: "ABCD2345", p_name: "Example Student", p_grade: 10, p_osis_number: "012345678", p_so_number: null };
  assert.deepEqual(parseGuestCheckIn(form), expected);
  form.set("so_number", " 0012 ");
  assert.deepEqual(parseGuestCheckIn(form), { ...expected, p_so_number: "0012" });
});

test("guest check-in rejects invalid codes, names, grades and filled honeypots", () => {
  for (const [field, value] of [["code", "ABCD2345-extra"], ["name", " "], ["grade", "13"], ["website", "bot"], ["osis", ""], ["osis", "12345678x"], ["so_number", "A".repeat(51)]]) {
    const form = submission();
    form.set(field, value);
    assert.equal(parseGuestCheckIn(form), null);
  }
});
