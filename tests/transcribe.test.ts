import { afterEach, beforeEach, expect, test, vi } from "vitest";

const create = vi.fn();
vi.mock("openai", () => ({ default: class { audio = { transcriptions: { create } }; } }));
import { POST } from "../app/api/transcribe/route";

const req = (pass: string, size?: number) => {
  const form = new FormData();
  if (size !== undefined) form.append("file", new File([new Uint8Array(size)], "a.wav"));
  return new Request("http://x/api/transcribe", { method: "POST", headers: { "x-passcode": pass }, body: form });
};

beforeEach(() => {
  create.mockReset().mockResolvedValue({ segments: [{ start: 1, end: 2, text: " こんにちは ", id: 0 }] });
  vi.stubEnv("APP_PASSCODE", "pw");
  vi.stubEnv("OPENAI_API_KEY", "dummy");
  vi.stubEnv("MOCK_AI", "");
});
afterEach(() => vi.unstubAllEnvs());

test("合言葉違いは401でOpenAIを呼ばない", async () => {
  expect((await POST(req("no", 10))).status).toBe(401);
  expect(create).not.toHaveBeenCalled();
});
test("ファイルなしは400、大きすぎは413", async () => {
  expect((await POST(req("pw"))).status).toBe(400);
  expect((await POST(req("pw", 4_000_001))).status).toBe(413);
});
test("キーなしは503", async () => {
  vi.stubEnv("OPENAI_API_KEY", "");
  const res = await POST(req("pw", 10));
  expect(res.status).toBe(503);
  expect((await res.json()).error).toBe("APIキーが未設定です");
});
test("区間を返す", async () => {
  const res = await POST(req("pw", 10));
  expect(await res.json()).toEqual({ segments: [{ start: 1, end: 2, text: "こんにちは" }] });
  expect(create.mock.calls[0][0]).toMatchObject({ model: "whisper-1", response_format: "verbose_json", language: "ja" });
});
test("OpenAIの失敗は502", async () => {
  create.mockRejectedValue(new Error("x"));
  expect((await POST(req("pw", 10))).status).toBe(502);
});
test("モックは VERCEL 上では無効", async () => {
  vi.stubEnv("MOCK_AI", "1");
  vi.stubEnv("VERCEL", "");
  await POST(req("pw", 10));
  expect(create).not.toHaveBeenCalled();
  vi.stubEnv("VERCEL", "1");
  await POST(req("pw", 10));
  expect(create).toHaveBeenCalled();
});
