#!/bin/sh
# 架空の会議音声を test-audio/ に作る(macOS 専用)。使い方: sh scripts/make-test-audio.sh [分]
set -eu
minutes="${1:-60}"
mkdir -p test-audio
tmp="test-audio/part.aiff"
say -v Kyoko -o "$tmp" "では打ち合わせを始めます。丼容器は今週中に追加で発注しましょう。発注は佐藤が金曜日までに出します。ピッキングの順番を変える案は保留にします。年末の最終出荷日は十二月二十八日で確定です。案内文の下書きは田中が作ります。"
seconds=$(afinfo "$tmp" | awk '/estimated duration/ {print $3}')
python3 -I - "$tmp" "$minutes" "$seconds" <<'PY'
import sys, subprocess, array
src, minutes, seconds = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
wav = "test-audio/part.wav"
subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@22050", "-c", "1", src, wav], check=True)
import wave
with wave.open(wav) as w:
    params, frames = w.getparams(), w.readframes(w.getnframes())
silence = b"\0\0" * 22050
with wave.open("test-audio/full.wav", "wb") as out:
    out.setparams(params)
    for _ in range(int(minutes * 60 / (seconds + 1)) + 1):
        out.writeframes(frames + silence)
PY
afconvert -f mp4f -d aac -b 64000 test-audio/full.wav "test-audio/meeting-${minutes}min.mp4"
rm test-audio/part.aiff test-audio/part.wav test-audio/full.wav
ls -lh "test-audio/meeting-${minutes}min.mp4"
