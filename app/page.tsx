"use client";

import { useEffect, useState } from "react";
import { decodeToMono16k, encodeWav, splitPoints } from "../lib/audio";
import { toMarkdown } from "../lib/markdown";
import { FatalError, transcribeAll } from "../lib/pipeline";
import { sampleMinutes, sampleSegments } from "../lib/sample";
import { applyDictionary, formatTime } from "../lib/transcript";
import type { DictEntry, Gap, Minutes, Segment } from "../lib/types";

const RATE = 16000;
const DICT_KEY = "ai-minutes-dictionary";

async function post(url: string, passcode: string, body: BodyInit) {
  const res = await fetch(url, { method: "POST", headers: { "x-passcode": encodeURIComponent(passcode) }, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data.error ?? `通信に失敗しました(${res.status})`;
    throw res.status === 401 || res.status === 503 ? new FatalError(message) : new Error(message);
  }
  return data;
}

type Result = { raw: Segment[]; segments: Segment[]; gaps: Gap[]; minutes: Minutes | null; sample: boolean };

export default function Home() {
  const [passcode, setPasscode] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dict, setDict] = useState<DictEntry[]>([{ wrong: "", right: "" }]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DICT_KEY) ?? "null");
      if (Array.isArray(saved) && saved.length) setDict(saved);
    } catch {}
  }, []);
  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    setSeconds(0);
    const timer = setInterval(() => setSeconds((Date.now() - started) / 1000), 500);
    return () => clearInterval(timer);
  }, [busy]);

  function saveDict(next: DictEntry[]) {
    setDict(next);
    localStorage.setItem(DICT_KEY, JSON.stringify(next));
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "失敗しました");
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  // 抽出に失敗しても全文は残る。
  async function extract(base: Omit<Result, "minutes">, previous: Minutes | null = null) {
    setResult({ ...base, minutes: previous });
    setStatus("決定事項とTODOを抽出しています");
    const { minutes } = await post("/api/extract", passcode, JSON.stringify({ segments: base.segments }));
    setResult({ ...base, minutes });
  }

  const start = () =>
    run(async () => {
      if (!file) return;
      setResult(null);
      setStatus("音声を読み込んで分割しています");
      const samples = await decodeToMono16k(file);
      const points = splitPoints(samples, RATE);
      const chunks = points.map((from, i) => {
        const to = points[i + 1] ?? samples.length;
        return {
          get blob() {
            return encodeWav(samples.subarray(from, to), RATE);
          },
          start: from / RATE,
          end: to / RATE,
        };
      });
      setStatus(`文字起こしをしています 0 / ${chunks.length}`);
      const { segments: raw, gaps } = await transcribeAll(
        chunks,
        async (blob) => {
          const form = new FormData();
          form.append("file", new File([blob], "part.wav", { type: "audio/wav" }));
          return (await post("/api/transcribe", passcode, form)).segments;
        },
        (done, total) => setStatus(`文字起こしをしています ${done} / ${total}`),
      );
      if (gaps.length === chunks.length) throw new Error("文字起こしに失敗しました。時間をおいて、もう一度試してください");
      await extract({ raw, segments: applyDictionary(raw, dict), gaps, sample: false });
    });

  const redo = () =>
    run(async () => {
      if (!result) return;
      const segments = applyDictionary(result.raw, dict);
      if (result.sample) setResult({ ...result, segments });
      else await extract({ raw: result.raw, segments, gaps: result.gaps, sample: false }, result.minutes);
    });

  const showSample = () => {
    setError("");
    setResult({
      raw: sampleSegments,
      segments: applyDictionary(sampleSegments, dict),
      gaps: [],
      minutes: sampleMinutes,
      sample: true,
    });
  };

  function download() {
    if (!result) return;
    const url = URL.createObjectURL(
      new Blob([toMarkdown(result.minutes, result.segments, result.gaps)], { type: "text/markdown" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "minutes.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const edit = (i: number, key: keyof DictEntry, value: string) =>
    saveDict(dict.map((d, j) => (j === i ? { ...d, [key]: value } : d)));

  return (
    <main>
      <header>
        <h1>AI議事録作成</h1>
        <p>
          <span className="ph">会議の音声から、</span>
          <span className="ph">決定事項・TODO・発言を</span>
          <span className="ph">時刻つきでまとめます。</span>
        </p>
        <button type="button" className="sub" onClick={showSample} disabled={busy}>
          サンプルを見る(架空データ)
        </button>
      </header>

      <section>
        <h2>音声から作る</h2>
        <p className="note">
          <span className="ph">音声はOpenAI、</span>
          <span className="ph">文字起こしは</span>
          <span className="ph">Anthropicに</span>
          <span className="ph">送られます。</span>
          <span className="ph">このアプリの</span>
          <span className="ph">サーバーには</span>
          <span className="ph">保存しません。</span>
          <span className="ph">架空の音声か、</span>
          <span className="ph">参加者の同意が</span>
          <span className="ph">ある録音だけを</span>
          <span className="ph">使ってください。</span>
          <span className="ph">パソコンのChromeか</span>
          <span className="ph">Safari向けです。</span>
        </p>
        <label>
          <span className="ph">合言葉</span><span className="ph">(持っている人だけ実行できます)</span>
          <input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} autoComplete="off" />
        </label>
        <label>
          音声ファイル(MP3 / MP4)
          <input type="file" accept=".mp3,.mp4,.m4a,audio/*,video/mp4" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <button type="button" onClick={start} disabled={busy || !file || !passcode}>
          議事録を作る
        </button>
      </section>

      <section>
        <h2>置換辞書</h2>
        <p className="note">
          <span className="ph">社名や商品名の</span>
          <span className="ph">誤字を直します。</span>
          <span className="ph">このブラウザにだけ</span>
          <span className="ph">保存します。</span>
        </p>
        {dict.map((d, i) => (
          <div className="row" key={i}>
            <input aria-label="誤" placeholder="誤" value={d.wrong} onChange={(e) => edit(i, "wrong", e.target.value)} />
            <input aria-label="正" placeholder="正" value={d.right} onChange={(e) => edit(i, "right", e.target.value)} />
            <button type="button" className="icon" aria-label="この行を削除" onClick={() => saveDict(dict.filter((_, j) => j !== i))}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        ))}
        <div className="actions">
          <button type="button" className="sub" onClick={() => saveDict([...dict, { wrong: "", right: "" }])}>
            行を追加
          </button>
          {result && (
            <button type="button" className="sub" onClick={redo} disabled={busy || (!result.sample && !passcode)}>
              辞書を反映して抽出し直す
            </button>
          )}
        </div>
      </section>

      <div aria-live="polite">
        {busy && <p className="status">{status}(経過 {formatTime(seconds)})</p>}
        {error && <p className="error">{error}</p>}
      </div>

      {result && (
        <section>
          <h2>結果{result.sample && "(架空のサンプル)"}</h2>
          {result.gaps.map((g) => (
            <p className="error" key={g.start}>
              文字起こしできなかった範囲: {formatTime(g.start)}〜{formatTime(g.end)}
            </p>
          ))}
          {result.minutes && (
            <>
              <List title="決定事項" items={result.minutes.decisions.map((d) => ({ time: d.time, text: d.text }))} />
              <List
                title="TODO"
                items={result.minutes.todos.map((t) => ({ time: t.time, text: `${t.task}(担当: ${t.owner} / 期限: ${t.due})` }))}
              />
              <List title="参加者発言" items={result.minutes.remarks.map((r) => ({ time: r.time, text: `${r.speaker}: ${r.point}` }))} />
              {result.sample && <p className="note"><span className="ph">サンプルの抽出結果は固定です。</span><span className="ph">辞書は全文にだけ反映されます。</span></p>}
            </>
          )}
          <button type="button" onClick={download} disabled={busy}>Markdownをダウンロード</button>
          <h3>文字起こし</h3>
          <ol className="lines">
            {result.segments.map((s, i) => (
              <li key={i}>
                <time>{formatTime(s.start)}</time>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer>
        <span className="ph">学習用の制作物です。</span>
        <span className="ph">サンプルは架空データです。</span>
        <a href="https://portfolio-v2-one-mocha.vercel.app">ポートフォリオへ戻る</a>
      </footer>
    </main>
  );
}

function List({ title, items }: { title: string; items: { time: string; text: string }[] }) {
  return (
    <>
      <h3>{title}</h3>
      <ul className="lines">
        {items.length === 0 && <li>なし</li>}
        {items.map((item, i) => (
          <li key={i}>
            <time>{item.time}</time>
            <span>{item.text}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
