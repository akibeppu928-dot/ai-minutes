import OpenAI from "openai";
import { checkPasscode, fail, isMock, passcodeFrom } from "../../../lib/auth";

export const maxDuration = 300;
const MAX_BYTES = 4_000_000;

export async function POST(request: Request) {
  if (!checkPasscode(passcodeFrom(request), process.env.APP_PASSCODE)) return fail(401, "合言葉が違います");
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return fail(400, "音声がありません");
  if (file.size > MAX_BYTES) return fail(413, "分割が大きすぎます");
  if (isMock()) return Response.json({ segments: [{ start: 0, end: 5, text: "これは確認用の固定の文字起こしです。" }] });
  if (!process.env.OPENAI_API_KEY) return fail(503, "APIキーが未設定です");
  try {
    const result = await new OpenAI().audio.transcriptions.create({
      file,
      model: "whisper-1",
      response_format: "verbose_json",
      language: "ja",
    });
    const segments = (result.segments ?? []).map((s) => ({ start: s.start, end: s.end, text: s.text.trim() }));
    return Response.json({ segments });
  } catch (error) {
    console.error("transcribe failed", error instanceof Error ? error.message : error);
    return fail(502, "文字起こしに失敗しました");
  }
}
