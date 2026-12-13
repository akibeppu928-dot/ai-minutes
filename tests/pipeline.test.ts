import { expect, test } from "vitest";
import { FatalError, transcribeAll } from "../lib/pipeline";

const chunks = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ blob: new Blob([String(i)]), start: i * 100, end: (i + 1) * 100 }));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const one = (text: string) => [{ start: 1, end: 2, text }];

test("完了が逆順でも時刻順、同時は最大4", async () => {
  let running = 0, peak = 0;
  const seen: number[] = [];
  const out = await transcribeAll(chunks(9), async (b) => {
    peak = Math.max(peak, ++running);
    const i = Number(await b.text());
    await wait((9 - i) * 2);
    running--;
    return one(String(i));
  }, (done) => seen.push(done));
  expect(peak).toBe(4);
  expect(out.segments.map((s) => s.start)).toEqual([1, 101, 201, 301, 401, 501, 601, 701, 801]);
  expect(out.gaps).toEqual([]);
  expect(seen.at(-1)).toBe(9);
});
test("2回失敗は再送で成功、3回失敗は抜けになる", async () => {
  const tries: Record<string, number> = {};
  const out = await transcribeAll(chunks(2), async (b) => {
    const i = await b.text();
    tries[i] = (tries[i] ?? 0) + 1;
    if (i === "1" || tries[i] < 3) throw new Error("x");
    return one("ok");
  }, () => {}, 0);
  expect(out.segments).toHaveLength(1);
  expect(out.gaps).toEqual([{ start: 100, end: 200 }]);
  expect(tries).toEqual({ "0": 3, "1": 3 });
});
test("合言葉違いなどは再送せず例外", async () => {
  let calls = 0;
  await expect(transcribeAll(chunks(10), async () => { calls++; throw new FatalError("合言葉が違います"); }, () => {}, 0))
    .rejects.toThrow("合言葉が違います");
  expect(calls).toBeLessThanOrEqual(4);
});
