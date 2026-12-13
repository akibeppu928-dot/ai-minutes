import { offsetSegments } from "./transcript";
import type { Gap, Segment } from "./types";

/** 再送しても直らないエラー(合言葉違い、キー未設定) */
export class FatalError extends Error {}

export async function transcribeAll(
  chunks: { blob: Blob; start: number; end: number }[],
  send: (blob: Blob) => Promise<Segment[]>,
  onProgress: (done: number, total: number) => void,
  retryWaitMs = 1500,
): Promise<{ segments: Segment[]; gaps: Gap[] }> {
  const results: (Segment[] | null)[] = new Array(chunks.length).fill(null);
  let next = 0;
  let done = 0;
  let fatal: unknown;

  async function worker() {
    while (next < chunks.length && !fatal) {
      const i = next++;
      for (let attempt = 0; attempt < 3 && !fatal; attempt++) {
        try {
          results[i] = offsetSegments(await send(chunks[i].blob), chunks[i].start);
          break;
        } catch (error) {
          if (error instanceof FatalError) fatal = error;
          else if (attempt < 2) await new Promise((r) => setTimeout(r, retryWaitMs * (attempt + 1)));
        }
      }
      onProgress(++done, chunks.length);
    }
  }

  await Promise.all(Array.from({ length: 4 }, worker));
  if (fatal) throw fatal;
  return {
    segments: results.flatMap((r) => r ?? []),
    gaps: chunks.filter((_, i) => results[i] === null).map(({ start, end }) => ({ start, end })),
  };
}
