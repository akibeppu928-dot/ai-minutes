import { expect, test, vi } from "vitest";
import { encodeWav, splitPoints } from "../lib/audio";

test("静かな場所で区切る", () => {
  const s = new Float32Array(30000).fill(0.5); // rate=100, 300秒
  s.fill(0, 10500, 10600);
  const p = splitPoints(s, 100);
  expect(p[0]).toBe(0);
  expect(p[1]).toBeGreaterThanOrEqual(10500);
  expect(p[1]).toBeLessThan(10600);
});
test("短い音は分割しない", () => {
  expect(splitPoints(new Float32Array(3000), 100)).toEqual([0]);
});
test("1時間でも各分割は120秒以下", () => {
  const n = 360000;
  const p = splitPoints(new Float32Array(n).fill(0.2), 100);
  const ends = [...p.slice(1), n];
  p.forEach((start, i) => expect(ends[i] - start).toBeLessThanOrEqual(12000));
});
test("120秒のWAVは4,000,000バイト以下で、形式が正しい", async () => {
  const blob = encodeWav(new Float32Array(16000 * 120), 16000);
  expect(blob.size).toBeLessThanOrEqual(4_000_000);
  const v = new DataView(await blob.arrayBuffer());
  expect(v.getUint32(24, true)).toBe(16000);
  expect(v.getUint16(34, true)).toBe(16);
  expect(v.getUint32(40, true)).toBe(16000 * 120 * 2);
});

test("音声が空なら読めない扱い", async () => {
  const { decodeToMono16k } = await import("../lib/audio");
  vi.stubGlobal("AudioContext", class {
    async decodeAudioData() { return { length: 0, numberOfChannels: 1, getChannelData: () => new Float32Array(0) }; }
    async close() {}
  });
  await expect(decodeToMono16k(new File([], "a.mp4"))).rejects.toThrow("このファイルの音声を読めませんでした");
  vi.unstubAllGlobals();
});
