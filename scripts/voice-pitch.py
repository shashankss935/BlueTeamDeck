"""Estimate median F0 (pitch) of TTS samples via autocorrelation."""
import wave, struct, os
import math

def f0_estimate(path):
    w = wave.open(path, 'rb')
    n = w.getnframes(); rate = w.getframerate(); ch = w.getnchannels()
    data = w.readframes(n)
    w.close()
    need = n * ch * 2
    data = (data + b'\x00' * (need - len(data)))[:need]
    samples = struct.unpack(f'<{n*ch}h', data)
    mono = samples[::ch]
    # analyze 40ms frames in the middle 60% of the clip
    frame = int(rate * 0.04)
    start = int(len(mono) * 0.2)
    end = int(len(mono) * 0.8)
    f0s = []
    min_lag = int(rate / 400)  # 400 Hz max
    max_lag = int(rate / 60)   # 60 Hz min
    for i in range(start, end - frame, frame * 2):
        seg = mono[i:i+frame]
        rms = math.sqrt(sum(s*s for s in seg) / len(seg))
        if rms < 300:  # skip silence
            continue
        best_lag, best_corr = 0, 0
        for lag in range(min_lag, max_lag):
            corr = sum(seg[j] * seg[j+lag] for j in range(0, frame - lag, 2))
            if corr > best_corr:
                best_corr, best_lag = corr, lag
        if best_lag and best_corr > 0:
            f0s.append(rate / best_lag)
    if not f0s:
        return None
    f0s.sort()
    return f0s[len(f0s)//2]

for v in ['tongtong','chuichui','xiaochen','jam','kazi','douji','luodo']:
    f0 = f0_estimate(f'/tmp/voicetest/{v}.wav')
    print(f"{v:10s} median F0 ≈ {f0:.0f} Hz  ({'higher-pitched' if f0 > 175 else 'lower-pitched'})")
