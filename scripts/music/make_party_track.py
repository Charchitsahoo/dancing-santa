"""
Renders the site's party track: public/audio/santa-party.mp3

    pip install numpy && python scripts/music/make_party_track.py     (needs ffmpeg)

LICENSING: every sound is synthesized below, with no samples or recordings. The two tunes are in the
public domain: "Jingle Bells" (J. Pierpont, 1857) and "Deck the Halls" (traditional Welsh, 16th c.).
The arrangement belongs to this project.

LOOPING: the song is 48 bars at 128 BPM, exactly 3,969,000 samples. Tails, echoes and reverb wrap
round from the end to the start, so the loop has no seam. The file carries PAD seconds of the loop
before and after it, which hides the silence MP3 encoders add. The player loops inside that padding.
Keep BPM, BARS and PAD in step with src/components/magic/party-track.ts.
"""
import pathlib, subprocess, wave
import numpy as np

SR, BPM, BARS, PAD = 44100, 128, 48, 0.5
S16 = 60 / BPM / 4 * SR                    # samples per 16th note (5167.97)
N = 3_969_000
KEY = 2                                    # written in C, sounds in D
rng = np.random.default_rng(25)
hz = lambda m: 440 * 2 ** ((m + KEY - 69) / 12)

def bus(): return np.zeros((2, N))
def put(b, x, step, gain=1.0, pan=0.0):
    """Adds a mono or stereo sound at a 16th-note position, wrapping round the loop."""
    x = np.atleast_2d(x)
    if x.shape[0] == 1: x = np.vstack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)]) * 1.414
    idx = (int(round(step * S16)) + np.arange(x.shape[1])) % N
    b[:, idx] += x * gain
def T(sec): return np.arange(int(sec * SR)) / SR
def fft_eq(x, curve):
    """Circular filter: `curve` maps frequency to gain."""
    f = np.fft.rfftfreq(x.shape[-1], 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) * curve(f), x.shape[-1])
def hp(fc, n=2): return lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** (2 * n))
def lp(fc, n=2): return lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * n))
def fade(x, a=0.002, r=0.01):
    na, nr = int(a * SR), int(r * SR); x = x.copy()
    x[..., :na] *= np.linspace(0, 1, na); x[..., -nr:] *= np.linspace(1, 0, nr); return x
def noise(sec): return rng.standard_normal(int(sec * SR))

def saw(f, sec, partials=60, phase=0.0, bright=1e9):
    """Band-limited saw with a low-pass that is part of the sum, so nothing aliases."""
    t = T(sec); out = np.zeros_like(t)
    for k in range(1, min(partials, int(17000 / f)) + 1):
        out += np.sin(2 * np.pi * k * f * t + k * phase) / k / (1 + (k * f / bright) ** 4) ** .5
    return out * 0.6

_cache = {}
def supersaw(m, sec, bright=9000, voices=5, width=0.011):
    key = (m, round(sec, 4), bright, voices)
    if key not in _cache:
        L = np.zeros(len(T(sec))); R = L.copy()
        for i, d in enumerate(np.linspace(-1, 1, voices)):
            v = saw(hz(m) * (1 + d * width), sec, 40, rng.uniform(0, 6.28), bright)
            p = (d if i % 2 else -d) * .8
            L += v * np.cos((p + 1) * np.pi / 4); R += v * np.sin((p + 1) * np.pi / 4)
        _cache[key] = fade(np.vstack([L, R]) / voices ** .5, .003, .02)
    return _cache[key]
def bell(m, sec=1.3):
    t = T(sec); f = hz(m)
    return fade(sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in
        [(1, 1, 4), (2, .45, 5.5), (2.76, .35, 8), (5.4, .22, 14), (8.9, .1, 24)] if f * r < 18000), .001, .05)

# ---- drums ----
t = T(.34); KICK = np.sin(2 * np.pi * (47 * t + 210 / 38 * (1 - np.exp(-38 * t)) / 1.0)) * np.exp(-t * 8.5)
KICK = fade(np.tanh(KICK * 2.2) * .95 + np.exp(-t * 420) * noise(.34) * .28, .0005, .04)
def drum(sec, lo, hi, dec):
    x = noise(sec); return fade(fft_eq(x, lambda f: hp(lo)(f) * lp(hi)(f)) * np.exp(-T(sec) * dec), .0005)
def clap():
    x = np.zeros(int(.3 * SR)); b = drum(.26, 900, 9000, 19)
    for d, g in ((0, .6), (.011, .7), (.023, 1)): i = int(d * SR); x[i:i + len(b)] += b[:len(x) - i] * g
    s = np.sin(2 * np.pi * 195 * T(.3)) * np.exp(-T(.3) * 26) * .7
    return x + s
CLAP, SNARE = clap(), drum(.16, 400, 10000, 26) + np.sin(2 * np.pi * 210 * T(.16)) * np.exp(-T(.16) * 34) * .8
HAT, OPEN, SHAKE = drum(.06, 8000, 17000, 75), drum(.24, 7000, 16000, 15), drum(.07, 5500, 12000, 45)
def sleigh():
    x = np.zeros(int(.22 * SR))
    for _ in range(9):
        i = int(rng.uniform(0, .03) * SR); tt = T(.22)[:len(x) - i]
        x[i:] += np.sin(2 * np.pi * rng.uniform(5200, 11500) * tt) * np.exp(-tt * rng.uniform(22, 40))
    return x / 4
SLEIGH = [np.vstack([sleigh(), sleigh()]) for _ in range(4)]
CRASH = np.vstack([drum(2.4, 4000, 15000, 1.9), drum(2.4, 4000, 15000, 1.9)])

# ---- tunes: (note, length in 16ths) per bar ----
JB = [[(76,4),(76,4),(76,8)]]*2 + [[(76,4),(79,4),(72,6),(74,2)], [(76,16)],
      [(77,4),(77,4),(77,6),(77,2)], [(77,4),(76,4),(76,4),(76,2),(76,2)]]
JB = JB + [[(76,4),(74,4),(74,4),(76,4)], [(74,8),(79,8)]] + JB + [[(79,4),(79,4),(77,4),(74,4)], [(72,12),(79,4)]]
DH_A = [[(79,6),(77,2),(76,4),(74,4)], [(72,4),(74,4),(76,4),(72,4)],
        [(74,2),(76,2),(77,2),(74,2),(76,6),(74,2)], [(72,4),(71,4),(72,8)]]
DH = DH_A + [[(74,6),(76,2),(77,4),(74,4)], [(76,6),(77,2),(79,4),(74,4)],
             [(76,2),(78,2),(79,4),(81,2),(83,2),(84,4)], [(83,4),(81,4),(79,8)]]
C, Am, F, G, D7, Em = (48,[60,64,67]), (45,[57,60,64]), (41,[57,60,65]), (43,[59,62,67]), (50,[60,62,66]), (40,[59,64,67])
JBC = [C, Am, C, Am, F, C, D7, G, C, Am, C, Am, F, C, G, C]
DHC = [C, Am, G, C, G, C, C, G]
CH = JBC + DHC + [F, G, Am, G] + JBC + [F, G, Am, G]          # 16 + 8 + 4 + 16 + 4 = 48 bars
DROP = lambda b: b < 16 or 28 <= b < 44
BUILD = lambda b: 24 <= b < 28
OUT = lambda b: b >= 44                                         # four bars that lift back into bar 0
assert len(CH) == BARS and all(sum(l for _, l in b) == 16 for b in JB + DH)

drums, bass, chords, lead, bells, fx = (bus() for _ in range(6))
for b in range(BARS):
    s0, (root, tri), last = b * 16, CH[b], b in (7, 15, 23, 35, 43)
    # drums
    for q in range(4):
        if not (b == 27 and q >= 2) and not (b == 47 and q == 3): put(drums, KICK, s0 + q * 4, .55 if BUILD(b) else .95)
        if q % 2 and b != 27: put(drums, CLAP, s0 + q * 4, .5)
        if not BUILD(b): put(drums, OPEN, s0 + q * 4 + 2, .30 if DROP(b) else .22, .15)
    for i in range(16):
        if not BUILD(b):
            put(drums, HAT, s0 + i, .2 if i % 4 == 2 else .11, -.35)
            if i % 2: put(drums, SHAKE, s0 + i, .13, .45)
        if i % 2 == 0: put(drums, SLEIGH[(i // 2) % 4], s0 + i, .34 if i % 4 == 0 else .2)
    if last:
        for i, g in ((12,.3),(13,.25),(14,.4),(15,.5)): put(drums, SNARE, s0 + i, g)
    # snare rolls into the drops
    if BUILD(b) or b >= 46:
        d = {24:4, 25:4, 26:2, 27:1, 46:2, 47:1}[b]
        ramp = (b - 24) / 4 if BUILD(b) else (b - 45) / 3
        for i in range(0, 16, d):
            if not (b in (27, 47) and i >= 14): put(drums, SNARE, s0 + i, .18 + .38 * (ramp + i / 64))
    if b in (0, 16, 28, 36, 44): put(fx, CRASH, s0, .34)
    # bass: off-beat drive with a gritty mid layer and a clean sub
    if DROP(b): pat = [(2,2,0),(3.99,0,0),(6,2,0),(10,2,0),(13,1,12),(14,2,0)]
    elif BUILD(b): pat = []
    else: pat = [(2,2,0),(6,2,0),(10,2,0),(14,2,7)]
    for st, ln, up in pat:
        if not ln: continue
        sec = ln * S16 / SR * .92; m = root - 12 + up; m += 12 if hz(m) < 41 else 0; tt = T(sec)
        x = np.tanh(saw(hz(m), sec, 24, 0, 1100) * 2.0) * (.45 + .55 * np.exp(-tt * 9)) * .55 + np.sin(2 * np.pi * hz(m) * tt) * .8
        put(bass, fade(x, .004, .015), s0 + st, .62)
    # chords: syncopated supersaw stabs in the drops, pumping pads elsewhere
    if DROP(b): hits = [(0,3),(3,3),(6,2),(8,3),(11,3),(14,2)]
    elif BUILD(b): hits = [(i, 2) for i in range(0, 16, 2)]
    else: hits = [(0,16)]
    for st, ln in hits:
        for m in tri + [tri[0] + 12]:
            br = 1500 + 1500 * (b - 24) + 90 * st if BUILD(b) else (6500 if DROP(b) else 2600)
            put(chords, supersaw(m, ln * S16 / SR * .9, br), s0 + st, .125 if DROP(b) else .1)
    # sparkling 16th arpeggio
    if (28 <= b < 44) or 8 <= b < 16 or OUT(b):
        ar = [tri[0]+12, tri[1]+12, tri[2]+12, tri[0]+24]
        for i in range(16): put(bells, bell(ar[[0,1,2,3,2,1,2,3][i % 8]] + 12, .35), s0 + i, .055, .6 if i % 2 else -.6)

def play(tune, bar0, lead_gain, bell_gain, octave=0, harmony=False):
    for i, bar in enumerate(tune):
        pos = 0
        for m, ln in bar:
            st = (bar0 + i) * 16 + pos; sec = min(ln * .86, 9) * S16 / SR; tt = T(sec)
            if lead_gain:
                e = .5 + .5 * np.exp(-tt * 7)
                put(lead, supersaw(m, sec, 10000, 7, .008) * e, st, lead_gain)
                put(lead, supersaw(m + 12, sec, 11000) * e, st, lead_gain * .38)
                if harmony:
                    ch = sorted(p + o for p in CH[bar0 + i][1] for o in (0, 12, 24))
                    put(lead, supersaw(max(p for p in ch if p < m - 2), sec, 7000) * e, st, lead_gain * .5)
            put(bells, bell(m + 12 + octave), st, bell_gain, .1)
            pos += ln
play(JB, 0, .30, .20)
play(DH, 16, .15, .30)
play(JB, 28, .30, .22, harmony=True)
# build and outro: a rising "jingle" riff that speeds up
for b, base in ((24,76),(25,77),(26,79),(27,81),(44,76),(45,77),(46,79),(47,81)):
    for i in ((0,4,8,12) if b in (24,44) else range(0,16,2) if b in (25,26,45,46) else range(14)):
        put(bells, bell(base + 12, .6), b * 16 + i, .2); put(lead, supersaw(base, S16 / SR * .8, 6000), b * 16 + i, .11 + .02 * (b % 4))
# noise risers and a downlift impact on each drop
for bar0, n in ((24, 4), (46, 2)):
    ln = n * 16 * S16 / SR - .1; tt = T(ln) / ln
    for lo, hi, p in ((600, 2500, .8), (2500, 7000, 1.8), (6000, 15000, 3)):
        x = np.vstack([fft_eq(noise(ln), lambda f: hp(lo)(f) * lp(hi)(f)) for _ in 'LR'])[:, :len(tt)]
        put(fx, fade(x * tt ** p, .01, .02), bar0 * 16, .12)
for bar0 in (0, 28):
    tt = T(1.2); put(fx, fade(np.sin(2 * np.pi * (34 * tt + 9 * (1 - np.exp(-6 * tt)))) * np.exp(-tt * 3.2), .001, .1), bar0 * 16, .5)

# ---- mix ----
kick_at = [b * 16 + q * 4 for b in range(BARS) for q in range(4) if not (b == 27 and q >= 2) and not (b == 47 and q == 3)]
duck = np.ones(N); L = int(4 * S16); curve = np.clip(np.arange(L) / (L * .62), 0, 1) ** 1.6
for s in kick_at: duck[(int(round(s * S16)) + np.arange(L)) % N] = curve
pump = lambda x, amt: x * (1 - amt + amt * duck)
def echo(x, steps, fb, n=5):
    out = np.zeros_like(x)
    for i in range(1, n + 1): out += np.roll(x[::-1] if i % 2 else x, int(round(steps * S16 * i)), axis=1) * fb ** i
    return fft_eq(out, lambda f: hp(400)(f) * lp(6500)(f))
ir_t = T(1.9); IR = np.zeros((2, N)); IR[:, :len(ir_t)] = np.vstack([noise(1.9), noise(1.9)]) * np.exp(-ir_t * 3.6) * np.minimum(ir_t / .012, 1)
IR = fft_eq(IR, lambda f: hp(350)(f) * lp(7500)(f)); IR /= np.sqrt((IR ** 2).sum(1, keepdims=True))
reverb = lambda x: np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(IR), N)

bass = pump(fft_eq(bass, hp(32)), 1.0)
chords = pump(fft_eq(chords, hp(190)), .85)
lead = fft_eq(lead, hp(260)); bells = fft_eq(bells, hp(500))
lead = pump(lead + echo(lead, 3, .33) * .8, .4)
bells = pump(bells + echo(bells, 3, .4), .25)
wet = pump(reverb(chords * .10 + lead * .16 + bells * .26 + fx * .15 + fft_eq(drums, hp(900)) * .05), .7)
drums, bass, chords, lead, bells, fx, wet = drums * .82, bass * .62, chords * 2.7, lead * 3.6, bells * 1.35, fx * 1.5, wet * 3.2
mix = drums + bass + chords + lead + bells + fx + wet
mix = fft_eq(mix, lambda f: hp(28)(f) * (1 + .22 / (1 + (6000 / np.maximum(f, 1)) ** 2)))

if "--stats" in __import__("sys").argv:
    db = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), 1)
    for name, x in dict(drums=drums, bass=bass, chords=chords, lead=lead, bells=bells, wet=wet, fx=fx, mix=mix).items():
        q = int(N / BARS); print(f"{name:7}", *(db(x[:, a * q:z * q]) for a, z in ((0, 16), (16, 24), (24, 28), (28, 44), (44, 48))))
    F = np.fft.rfftfreq(N, 1 / SR); P = (np.abs(np.fft.rfft(mix)) ** 2).sum(0)
    for lo, hi in ((20, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)):
        print(lo, hi, round(10 * np.log10(P[(F >= lo) & (F < hi)].sum() / P.sum()), 1))
# ---- master: glue saturation, then a look-ahead limiter; both are circular too ----
mix /= np.percentile(np.abs(mix), 99.9); mix = np.tanh(mix * .78)
CEIL = .82; w = 221
need = np.minimum(1, CEIL / np.maximum(np.abs(mix).max(0), 1e-6))
m = need.copy()
for sh in (1, 2, 4, 8, 16, 32, 64, 93): m = np.minimum(m, np.roll(m, sh)); m = np.minimum(m, np.roll(m, -sh))
gain = np.fft.irfft(np.fft.rfft(m) * np.fft.rfft(np.r_[np.hanning(w) / np.hanning(w).sum(), np.zeros(N - w)]), N); gain = np.roll(gain, -(w // 2))
mix *= gain
print("peak", np.abs(mix).max(), "seam jump", np.abs(mix[:, 0] - mix[:, -1]).max(), "typical jump", np.abs(np.diff(mix)).mean())

root = pathlib.Path(__file__).resolve().parents[2]; out = root / "public/audio"; out.mkdir(parents=True, exist_ok=True)
p = int(PAD * SR); full = np.concatenate([mix[:, -p:], mix, mix[:, :p]], axis=1)
tmp = pathlib.Path("/tmp/santa-party.wav")
with wave.open(str(tmp), "wb") as wv:
    wv.setnchannels(2); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes((full.T * 32767).astype("<i2").tobytes())
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp), "-c:a", "libmp3lame", "-b:a", "160k",
    "-metadata", "title=Santa Party (Jingle Bells / Deck the Halls)", "-metadata", "copyright=Original arrangement of public-domain carols",
    str(out / "santa-party.mp3")], check=True)
