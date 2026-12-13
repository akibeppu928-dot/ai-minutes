import { expect, test } from "vitest";
import { toMarkdown } from "../lib/markdown";
import { sampleMinutes, sampleSegments } from "../lib/sample";

const empty = { decisions: [], todos: [], remarks: [] };

test("見出しの順と全文の行", () => {
  const md = toMarkdown(empty, [{ start: 125, end: 130, text: "本文" }], []);
  const at = ["## 決定事項", "## TODO", "## 参加者発言", "## 文字起こし"].map((h) => md.indexOf(h));
  expect(at.every((i) => i >= 0)).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
  expect(md).toContain("[00:02:05] 本文");
  expect(md.match(/^- なし$/gm)).toHaveLength(3);
});
test("抜けた範囲を出す", () => {
  expect(toMarkdown(empty, [], [{ start: 120, end: 230 }])).toContain("文字起こしできなかった範囲: 00:02:00〜00:03:50");
});
test("サンプルは中身がある", () => {
  expect(sampleSegments.length).toBeGreaterThan(5);
  const md = toMarkdown(sampleMinutes, sampleSegments, []);
  expect(md).toContain(sampleMinutes.todos[0].task);
});
test("抽出できていなくても全文は保存できる", () => {
  const md = toMarkdown(null, [{ start: 1, end: 2, text: "本文" }], []);
  expect(md.match(/^- 抽出できませんでした$/gm)).toHaveLength(3);
  expect(md).toContain("[00:00:01] 本文");
});
