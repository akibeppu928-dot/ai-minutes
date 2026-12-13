// 区切り位置と WAV 化は純粋な関数。decodeToMono16k だけがブラウザ専用。
export function splitPoints(samples: Float32Array, rate: number, targetSec = 110, searchSec = 10): number[] {
  const points = [0];
  const max = Math.round((targetSec + searchSec) * rate);
  const win = Math.max(1, Math.round(rate / 2));
  let start = 0;
  while (samples.length - start > max) {
    const from = start + Math.round((targetSec - searchSec) * rate);
    let best = from;
    let bestPower = Infinity;
    for (let w = from; w + win <= start + max; w += win) {
      let power = 0;
      for (let i = w; i < w + win; i++) power += samples[i] * samples[i];
      if (power < bestPower) [best, bestPower] = [w, power];
    }
    start = best + Math.floor(win / 2);
    points.push(start);
  }
  return points;
}

export function encodeWav(samples: Float32Array, rate: number): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 0x7fff, true);
  }
  return new Blob([view], { type: "audio/wav" });
}

export async function decodeToMono16k(file: File): Promise<Float32Array> {
  let context: AudioContext | undefined;
  try {
    context = new AudioContext({ sampleRate: 16000 });
    const buffer = await context.decodeAudioData(await file.arrayBuffer());
    if (buffer.length === 0) throw new Error("empty");
    if (buffer.numberOfChannels === 1) return buffer.getChannelData(0); // コピーしない
    const mono = new Float32Array(buffer.length);
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) mono[i] += data[i] / buffer.numberOfChannels;
    }
    return mono;
  } catch {
    throw new Error("このファイルの音声を読めませんでした");
  } finally {
    await context?.close();
  }
}
