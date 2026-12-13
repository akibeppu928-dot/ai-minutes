export type Segment = { start: number; end: number; text: string }; // 秒、全体の時刻
export type DictEntry = { wrong: string; right: string };
export type Gap = { start: number; end: number };
export type Minutes = {
  decisions: { text: string; time: string }[];
  todos: { task: string; owner: string; due: string; time: string }[]; // 不明は "未定"
  remarks: { speaker: string; point: string; time: string }[]; // 不明は "不明"
};
