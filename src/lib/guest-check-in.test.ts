import assert from "node:assert/strict";
import test from "node:test";
import { parseGuestCheckIn } from "./guest-check-in.ts";

function submission() {
  const form = new FormData();
  form.set("code", "ABCD2345");
  form.set("name", "  Example   Student ");
  form.set("grade", "10");
  return form;
}

test("guest check-in sends only the code, normalized name and grade", () => {
  const form = submission();
  form.set("osis", "123456789");
  assert.deepEqual(parseGuestCheckIn(form), { p_code: "ABCD2345", p_name: "Example Student", p_grade: 10 });
});

test("guest check-in rejects invalid codes, names, grades and filled honeypots", () => {
  for (const [field, value] of [["code", "ABCD2345-extra"], ["name", " "], ["grade", "13"], ["website", "bot"]]) {
    const form = submission();
    form.set(field, value);
    assert.equal(parseGuestCheckIn(form), null);
  }
});
