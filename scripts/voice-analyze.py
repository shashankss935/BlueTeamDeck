"""Analyze TTS voice samples: duration, RMS volume, peak, silence tail."""
import wave, struct, json, os

def analyze(path):
    w = wave.open(path, 'rb')
    n = w.getnframes(); rate = w.getframerate(); ch = w.getnchannels(); sw = w.getsampwidth()
    data = w.readframes(n)
    need = n * ch * sw
    if len(data) < need: data = data + b'\x00' * (need - len(data))
    data = data[:need]
    w.close()
    if sw != 2:
        return {'file': os.path.basename(path), 'error': f'sampwidth={sw}'}
    samples = struct.unpack(f'<{n*ch}h', data)
    peak = max(abs(s) for s in samples) / 32768
    rms = (sum(s*s for s in samples) / len(samples)) ** 0.5 / 32768
    dur = n / rate
    thr = peak * 0.01 * 32768
    tail = 0
    for s in reversed(samples):
        if abs(s) > thr: break
        tail += 1
    return {
        'file': os.path.basename(path),
        'duration_sec': round(dur, 2),
        'rate': rate, 'channels': ch,
        'peak': round(peak, 3),
        'rms': round(rms, 4),
        'tail_silence_sec': round(tail / rate / ch, 2),
    }

out = []
d = '/tmp/voicetest'
for f in sorted(os.listdir(d)):
    if f.endswith('.wav'):
        out.append(analyze(os.path.join(d, f)))
print(json.dumps(out, indent=1))
