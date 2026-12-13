import { createHash, timingSafeEqual } from "node:crypto";

const hash = (s: string) => createHash("sha256").update(s).digest();

export function checkPasscode(given: string | null, expected: string | undefined): boolean {
  if (!expected || given === null) return false;
  return timingSafeEqual(hash(given), hash(expected));
}

// ヘッダーに日本語は入れられないので、画面側は encodeURIComponent して送る。
export function passcodeFrom(request: Request): string | null {
  const raw = request.headers.get("x-passcode");
  if (raw === null) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export const isMock = () => process.env.MOCK_AI === "1" && !process.env.VERCEL;

export const fail = (status: number, error: string) => Response.json({ error }, { status });
