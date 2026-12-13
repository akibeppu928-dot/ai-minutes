import { expect, test } from "vitest";
import { applyDictionary, formatTime, offsetSegments } from "../lib/transcript";

const seg = [{ start: 0, end: 1, text: "みなと商事とみなと" }];

test("formatTime", () => {
  expect(formatTime(0)).toBe("00:00:00");
  expect(formatTime(3725.9)).toBe("01:02:05");
});
test("長い語を先に、1回だけ置換する", () => {
  const out = applyDictionary(seg, [{ wrong: "みなと", right: "港" }, { wrong: "みなと商事", right: "MINATO商事" }]);
  expect(out[0].text).toBe("MINATO商事と港");
});
test("置換後の文字は再置換しない", () => {
  expect(applyDictionary([{ start: 0, end: 1, text: "A" }], [{ wrong: "A", right: "AA" }])[0].text).toBe("AA");
});
test("誤が空の行は無視し、記号は文字どおり扱う", () => {
  expect(applyDictionary(seg, [{ wrong: "", right: "X" }])[0].text).toBe(seg[0].text);
  expect(applyDictionary([{ start: 0, end: 1, text: "A+B (仮)" }], [{ wrong: "+B (仮)", right: "$&" }])[0].text).toBe("A$&");
});
test("offsetSegments", () => {
  expect(offsetSegments([{ start: 1, end: 2, text: "a" }], 120)[0]).toEqual({ start: 121, end: 122, text: "a" });
});
