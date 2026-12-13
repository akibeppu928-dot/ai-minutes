import { expect, test } from "vitest";
import { checkPasscode } from "../lib/auth";

test("合言葉", () => {
  expect(checkPasscode("abc", undefined)).toBe(false);
  expect(checkPasscode("", "")).toBe(false);
  expect(checkPasscode(null, "abc")).toBe(false);
  expect(checkPasscode("abd", "abc")).toBe(false);
  expect(checkPasscode("abc", "abc")).toBe(true);
});
