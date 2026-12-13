import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { checkPasscode, fail, isMock, passcodeFrom } from "../../../lib/auth";
import { buildPrompt, MinutesSchema, SegmentsSchema, SYSTEM_PROMPT } from "../../../lib/extract";
import { sampleMinutes } from "../../../lib/sample";

export const maxDuration = 300;

export async function POST(request: Request) {
  if (!checkPasscode(passcodeFrom(request), process.env.APP_PASSCODE)) return fail(401, "合言葉が違います");
  const body = SegmentsSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "文字起こしがありません");
  const { segments } = body.data;
  if (segments.length === 0) return Response.json({ minutes: { decisions: [], todos: [], remarks: [] } });
  if (isMock()) return Response.json({ minutes: sampleMinutes });
  if (!process.env.ANTHROPIC_API_KEY) return fail(503, "APIキーが未設定です");
  try {
    const message = await new Anthropic().beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildPrompt(segments) }],
      output_config: { format: betaZodOutputFormat(MinutesSchema) },
    });
    if (message.stop_reason === "refusal") return fail(502, "抽出が拒否されました");
    if (message.stop_reason === "max_tokens" || !message.parsed_output) return fail(502, "抽出が最後まで終わりませんでした");
    return Response.json({ minutes: message.parsed_output });
  } catch (error) {
    console.error("extract failed", error instanceof Error ? error.message : error);
    return fail(502, "抽出に失敗しました");
  }
}
