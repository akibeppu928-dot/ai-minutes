import { formatTime } from "./transcript";
import type { Gap, Minutes, Segment } from "./types";

const list = (items: string[] | undefined) =>
  !items ? ["- 抽出できませんでした"] : items.length ? items.map((t) => `- ${t}`) : ["- なし"];

export function toMarkdown(minutes: Minutes | null, segments: Segment[], gaps: Gap[]): string {
  return [
    "# 議事録",
    ...gaps.map((g) => `\n> 文字起こしできなかった範囲: ${formatTime(g.start)}〜${formatTime(g.end)}`),
    "",
    "## 決定事項",
    ...list(minutes?.decisions.map((d) => `${d.text} (${d.time})`)),
    "",
    "## TODO",
    ...list(minutes?.todos.map((t) => `${t.task} / 担当: ${t.owner} / 期限: ${t.due} (${t.time})`)),
    "",
    "## 参加者発言",
    ...list(minutes?.remarks.map((r) => `${r.speaker}: ${r.point} (${r.time})`)),
    "",
    "## 文字起こし",
    "",
    ...segments.map((s) => `[${formatTime(s.start)}] ${s.text}  `),
    "",
  ].join("\n");
}
