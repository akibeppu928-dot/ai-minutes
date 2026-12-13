import { afterEach, beforeEach, expect, test, vi } from "vitest";

const parse = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({ default: class { beta = { messages: { parse } }; } }));
import { POST } from "../app/api/extract/route";
import { buildPrompt } from "../lib/extract";

const segments = [{ start: 65, end: 70, text: "発注します" }];
const minutes = { decisions: [], todos: [{ task: "発注", owner: "未定", due: "未定", time: "00:01:05" }], remarks: [] };
const req = (body: unknown, pass = "pw") =>
  new Request("http://x/api/extract", { method: "POST", headers: { "x-passcode": pass }, body: JSON.stringify(body) });

beforeEach(() => {
  parse.mockReset().mockResolvedValue({ stop_reason: "end_turn", parsed_output: minutes });
  vi.stubEnv("APP_PASSCODE", "pw");
  vi.stubEnv("ANTHROPIC_API_KEY", "dummy");
  vi.stubEnv("MOCK_AI", "");
});
afterEach(() => vi.unstubAllEnvs());

test("buildPrompt", () => {
  expect(buildPrompt(segments)).toContain("[00:01:05] 発注します");
});
test("合言葉違いは401、形の違う本文は400", async () => {
  expect((await POST(req({ segments }, "no"))).status).toBe(401);
  expect((await POST(req({ segments: "x" }))).status).toBe(400);
  expect((await POST(new Request("http://x", { method: "POST", headers: { "x-passcode": "pw" }, body: "{" }))).status).toBe(400);
  expect(parse).not.toHaveBeenCalled();
});
test("発言が空ならClaudeを呼ばず空の議事録", async () => {
  const res = await POST(req({ segments: [] }));
  expect(await res.json()).toEqual({ minutes: { decisions: [], todos: [], remarks: [] } });
  expect(parse).not.toHaveBeenCalled();
});
test("キーなしは503", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  expect((await POST(req({ segments }))).status).toBe(503);
});
test("議事録を返す", async () => {
  const res = await POST(req({ segments }));
  expect(await res.json()).toEqual({ minutes });
  expect(parse.mock.calls[0][0]).toMatchObject({ model: "claude-opus-5-5", fallbacks: "default", max_tokens: 16000 });
});
test("拒否・打ち切り・失敗は502", async () => {
  for (const stop_reason of ["refusal", "max_tokens"]) {
    parse.mockResolvedValueOnce({ stop_reason, parsed_output: minutes });
    expect((await POST(req({ segments }))).status).toBe(502);
  }
  parse.mockRejectedValueOnce(new Error("x"));
  expect((await POST(req({ segments }))).status).toBe(502);
});
test("抽出基準: 保留の決定は決定事項、発言欄に文字起こしへの感想を書かない", async () => {
  await POST(req({ segments }));
  const system = parse.mock.calls[0][0].system;
  expect(system).toContain("保留にすると決めたことは、決定事項に入れる");
  expect(system).toContain("文字起こしの品質・表記・重複についての感想は書かない");
  expect(system).toContain("同じ内容は1回にまとめる");
});
