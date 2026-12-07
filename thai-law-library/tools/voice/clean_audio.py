"""ทำความสะอาดเสียง: ตัดเสียงรบกวนรอบข้าง (spectral gating) + ปรับเนื้อเสียงให้ใส (EQ) + ปรับความดังมาตรฐาน
ใช้ได้ทั้งกับไฟล์เสียงต้นฉบับ (reference) และไฟล์ที่สร้างแล้ว
    python clean_audio.py in.wav out.wav [--strength 1.0]
"""
import sys, subprocess, tempfile, os
import numpy as np, soundfile as sf
from scipy.signal import stft, istft

def frame_db(w, sr, win=0.03):
    n = int(sr * win); k = len(w) // n
    if k == 0: return np.array([-120.0])
    r = np.sqrt(np.mean(w[:k * n].reshape(k, n) ** 2, axis=1) + 1e-12)
    return 20 * np.log10(r)

def spectral_gate(w, sr, strength=1.0):
    nper = 1024 if sr >= 22050 else 512
    f, t, Z = stft(w, sr, nperseg=nper, noverlap=nper * 3 // 4)
    mag, ph = np.abs(Z), np.angle(Z)
    e = mag.mean(axis=0)
    quiet = mag[:, e <= np.percentile(e, 12)]                 # ช่วงเงียบที่สุด 12% = โปรไฟล์เสียงรบกวน
    nmean, nstd = quiet.mean(axis=1, keepdims=True), quiet.std(axis=1, keepdims=True)
    thr = nmean + (1.5 * strength) * nstd
    mask = (mag > thr).astype(np.float32)
    # ทำให้มาสก์นุ่มนวล (กันเสียงแตก/เสียงโลหะ)
    from scipy.ndimage import uniform_filter
    mask = uniform_filter(mask, size=(3, 5))
    floor = 10 ** (-(30 * strength) / 20)                       # ลดเสียงรบกวนลง ~30 dB
    g = floor + (1 - floor) * mask
    out = mag * g
    _, y = istft(out * np.exp(1j * ph), sr, nperseg=nper, noverlap=nper * 3 // 4)
    return y[:len(w)].astype(np.float32)

def clean(inp, outp, strength=1.0, sr_out=None):
    w, sr = sf.read(inp, dtype='float32', always_2d=False)
    if w.ndim > 1: w = w.mean(axis=1)
    y = spectral_gate(w, sr, strength)
    tmp = tempfile.mktemp(suffix='.wav'); sf.write(tmp, y, sr)
    # ตัดเสียงอู้ความถี่ต่ำ · ลดเสียงก้อง/ฮัม · เพิ่มความชัด (presence) เล็กน้อย · ลดเสียงซ่า · ความดังมาตรฐาน -18 LUFS
    af = ('highpass=f=75,lowpass=f=10500,'
          'equalizer=f=250:t=q:w=1.2:g=-2,equalizer=f=3200:t=q:w=1.0:g=2.5,equalizer=f=7500:t=q:w=1.5:g=-1.5,'
          'afftdn=nr=10:nf=-50:tn=1,'
          'loudnorm=I=-18:TP=-1.5:LRA=7')
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', af]
    if sr_out: cmd += ['-ar', str(sr_out)]
    else: cmd += ['-ar', str(sr)]
    subprocess.run(cmd + ['-ac', '1', outp], check=True); os.remove(tmp)

if __name__ == '__main__':
    a = sys.argv[1:]; s = float(a[a.index('--strength') + 1]) if '--strength' in a else 1.0
    clean(a[0], a[1], s)
    for p in (a[0], a[1]):
        w, sr = sf.read(p, dtype='float32'); d = frame_db(w if w.ndim == 1 else w.mean(1), sr)
        print(p, 'noise floor(p10) %.1f dB  speech(p90) %.1f dB  SNR≈%.1f dB' % (np.percentile(d, 10), np.percentile(d, 90), np.percentile(d, 90) - np.percentile(d, 10)))
