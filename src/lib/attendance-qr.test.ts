import assert from "node:assert/strict";
import test from "node:test";
import { attendanceCodeFromQr } from "./attendance-qr.ts";

const origin = "https://hatchx.vercel.app";

test("accepts attendance links from Hatchx production and the current deployment", () => {
  assert.equal(attendanceCodeFromQr("https://hatchx.org/clubs/check-in?code=ABCD2345", origin), "ABCD2345");
  assert.equal(attendanceCodeFromQr(`${origin}/clubs/check-in?code=ABCD2345`, origin), "ABCD2345");
});

test("rejects foreign sites, malformed codes, duplicate codes and other Hatchx routes", () => {
  for (const value of [
    "https://hatchx.org.example.com/clubs/check-in?code=ABCD2345",
    "https://hatchx.org@evil.example/clubs/check-in?code=ABCD2345",
    "http://hatchx.org/clubs/check-in?code=ABCD2345",
    "https://hatchx.org/forms?code=ABCD2345",
    "https://hatchx.org/clubs/check-in?code=ABC",
    "https://hatchx.org/clubs/check-in?code=ABCD2345&code=ZZZZ2222",
    "ABCD2345",
  ]) assert.equal(attendanceCodeFromQr(value, origin), null);
});
