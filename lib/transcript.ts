import type { DictEntry, Segment } from "./types";

export function formatTime(sec: number): string {
  const s = Math.floor(sec);
  return [s / 3600, (s % 3600) / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":");
}

export function applyDictionary(segments: Segment[], dict: DictEntry[]): Segment[] {
  const entries = dict.filter((d) => d.wrong).sort((a, b) => b.wrong.length - a.wrong.length);
  if (entries.length === 0) return segments;
  const map = new Map(entries.map((d) => [d.wrong, d.right]));
  const re = new RegExp(entries.map((d) => d.wrong.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  return segments.map((s) => ({ ...s, text: s.text.replace(re, (m) => map.get(m)!) }));
}

export function offsetSegments(segments: Segment[], offsetSec: number): Segment[] {
  return segments.map((s) => ({ ...s, start: s.start + offsetSec, end: s.end + offsetSec }));
}
