# Full 73.80 s soundtrack + SFX + untouched Indonesian VO for Goddard & Apollo 11.
# Writes audio/out/mix.wav (48 kHz stereo, 2214 / 30 s), stems, and cues.md.
import os
import json
import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d
from dsp import SR, ns, rng, pan, place, fades, dbg, make_ir, convolve_st, integrated, true_peak, lp, hp, bp, st, read_wav, write_wav
import instruments as I
import sfx_gen as X

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

FPS, TOTAL = 30, 2214
DUR = TOTAL / FPS
N = ns(DUR)
F = I.m2f
R0 = rng(1926)
def R():
    return rng(int(R0.integers(1 << 30)))

# Picture timestamps (match story.ts)
HOOK_CRASH_T = 4.25
FLASH_T = 190 / FPS
PRESS_T = 12.60
IGNITE_T = 13.00
LIFTOFF_T = 16.40
STALL_T = 25.50
APOGEE_T = 26.80
CRASH_T = 29.20
RELIEF_T = 33.40
PRESS_SHOT_T = 35.80
DEMO_SHOT_T = 46.10
APOLLO_SHOT_T = 61.30
APOLLO_IGNITE_T = 61.80
APOLLO_LIFT_T = 62.60

cues = []
def cue(t, what):
    cues.append((t, what))

class Band:
    def __init__(self):
        self.tr = {}
    def add(self, name, x, t, p=0.0, g=1.0):
        if name not in self.tr:
            self.tr[name] = np.zeros((2, N))
        place(self.tr[name], pan(x, p) if np.ndim(x) == 1 else x, t, g)

B = Band()
def TR(hz, depth=0.3):
    return lambda t: 1 - depth * (0.5 + 0.5 * np.sin(2 * np.pi * hz * t))

# =====================================================================================
# MUSIC: 8-bar original C-major adventure theme, reprise, playful physics, grand Apollo
# =====================================================================================
Q = 0.55  # ~109 BPM
THEME = [
    (0, 1, 72), (1, 1, 76), (2, 2, 79),
    (4, 1, 81), (5, 0.5, 79), (5.5, 0.5, 77), (6, 1, 76), (7, 1, 74),
    (8, 1, 72), (9, 1, 76), (10, 1, 79), (11, 1, 84),
    (12, 2, 83), (14, 2, 79),
]
BASS_8 = [(0, 48), (2, 55), (4, 53), (6, 48), (8, 48), (10, 55), (12, 55), (14, 48)]

# 1) Hook (0..6.3 s): quick cheeky glock + pizzicato
for b0, d, m in THEME[:8]:
    B.add("glock", I.glock(F(m), 0.75, R(), dur=d * Q), b0 * Q, -0.15, 0.55)
    B.add("pluck", I.pluck(F(m - 12), 0.7, R(), dur=d * Q), b0 * Q, 0.15, 0.5)
B.add("tuba", I.brass(F(43), 0.6, 0.85, R(), kind="tuba", fall=-2.0), HOOK_CRASH_T + 0.25, 0.0, 0.9)

# 2) Latar & Eskalasi (6.4..25.4 s): full 16-beat theme + horn fanfare
for rep, t_base in [(0, 6.5), (1, 16.4)]:
    for b0, d, m in THEME:
        t0 = t_base + b0 * Q
        if t0 < 25.4:
            B.add("glock", I.glock(F(m), 0.75, R(), dur=d * Q), t0, -0.2, 0.5)
            B.add("pluck", I.pluck(F(m - 12), 0.7, R(), dur=d * Q), t0, 0.2, 0.45)
    for b0, m in BASS_8:
        t0 = t_base + b0 * Q
        if t0 < 25.4:
            B.add("bass", I.pluck(F(m), 0.85, R(), dur=1.8 * Q), t0, 0.0, 0.8)
    for k in range(16):
        t0 = t_base + k * Q
        if t0 < 25.4:
            B.add("perc", I.brush(0.25 if k % 2 else 0.45, R(), dur=0.35), t0, 0.1, 0.35)

B.add("horn", I.brass(F(60), 1.6, 0.75, R(), kind="horn"), LIFTOFF_T, -0.25, 0.7)
B.add("horn", I.brass(F(67), 1.8, 0.85, R(), kind="horn"), LIFTOFF_T + 2.2, 0.25, 0.75)

# 3) Momen Gagal (25.5..35.8 s): tense tremolo pad + comic tuba fall + relief warm chord
B.add("pad", I.pad([F(48), F(55), F(63)], 3.8, 0.55, R(), att=0.25, rel=0.6, warm=0.5, detune=0.004, trem=TR(5.5)), STALL_T, 0.0, 0.7)
B.add("tuba", I.brass(F(48), 0.35, 0.85, R(), kind="tuba"), CRASH_T + 0.15, 0.0, 0.9)
B.add("tuba", I.brass(F(41), 0.7, 0.9, R(), kind="tuba", fall=-2.5), CRASH_T + 0.6, 0.0, 0.95)
B.add("vibes", I.vibes(F(67), 0.65, R(), dur=1.8), RELIEF_T, 0.0, 0.75)

# 4) Press Mockery (35.8..46.1 s): pompous pizzicato & tuba march
for k in range(18):
    t0 = PRESS_SHOT_T + k * 0.55
    if t0 < DEMO_SHOT_T - 0.3:
        m = [55, 59, 62, 59, 55, 58, 62, 58][k % 8]
        B.add("bass", I.pluck(F(m - 12), 0.8, R(), dur=0.45), t0, -0.15, 0.75)
        if k % 2 == 0:
            B.add("tuba", I.brass(F(m - 12), 0.35, 0.7, R(), kind="tuba"), t0, 0.15, 0.6)

# 5) Physics Demo (46.1..61.3 s): curious music-box / vibes arpeggios
DEMO_NOTES = [72, 76, 79, 84, 79, 76, 74, 77, 81, 86, 81, 77]
for k in range(28):
    t0 = DEMO_SHOT_T + k * 0.52
    if t0 < APOLLO_SHOT_T - 0.3:
        m = DEMO_NOTES[k % len(DEMO_NOTES)]
        B.add("mbox", I.musicbox(F(m), 0.65, R(), dur=0.9), t0, -0.2 if k % 2 else 0.2, 0.65)
        if k % 4 == 0:
            B.add("vibes", I.vibes(F(m - 12), 0.55, R(), dur=1.8), t0, 0.0, 0.55)

# 6) Apollo 11 & 1969 Correction (61.3..73.8 s): grand horn reprise + warm final chord
B.add("horn", I.brass(F(60), 2.2, 0.85, R(), kind="horn"), APOLLO_SHOT_T + 0.2, -0.2, 0.85)
B.add("horn", I.brass(F(67), 2.4, 0.9, R(), kind="horn"), APOLLO_LIFT_T + 1.0, 0.2, 0.9)
B.add("pad", I.pad([F(48), F(60), F(67), F(72)], 5.5, 0.6, R(), att=0.6, rel=1.2, warm=0.75, detune=0.003), APOLLO_LIFT_T + 1.8, 0.0, 0.7)
B.add("glock", I.glock(F(72), 0.65, R(), dur=1.4), 71.8, 0.0, 0.65)

# =====================================================================================
# SFX
# =====================================================================================
S = {}
def sfx(name, x, t, p=0.0, g=1.0):
    if name not in S:
        S[name] = np.zeros((2, N))
    place(S[name], pan(x, p) if np.ndim(x) == 1 else x, t, g)

def rocket_roar(dur, r):
    n = ns(dur)
    t = np.arange(n) / SR
    noise = r.standard_normal(n)
    low = lp(noise, 260) * 1.6 + bp(noise, 240, 1200, 1) * 0.7
    env = np.minimum(1.0, t / 0.22) * np.minimum(1.0, (dur - t) / 0.25)
    return fades(low * env, 0.01, 0.05)

def fall_whistle(dur):
    n = ns(dur)
    t = np.arange(n) / SR
    u = t / dur
    freq = 1250 * (0.28 ** u)
    y = np.sin(2 * np.pi * np.cumsum(freq) / SR) * (0.65 + 0.35 * u)
    return fades(y, 0.04, 0.02)

def crash_boom(r):
    d = 1.4
    t = np.arange(ns(d)) / SR
    thump = np.sin(2 * np.pi * np.cumsum(110 * np.exp(-t / 0.09) + 36) / SR) * np.exp(-t / 0.22)
    debris = bp(r.standard_normal(len(t)), 250, 2800, 1) * np.exp(-t / 0.18) * 0.85
    return fades(thump + debris, 0.001, 0.15)

# Outdoor breeze
sfx("amb", X.breeze(DUR, R(), level=0.45, gust=0.1), 0.0, 0.0, 0.45)

# Hook: mini launch, whistle, cabbage crash, flash whoosh
sfx("rocket", rocket_roar(2.2, R()), 0.5, 0.0, 0.7)
sfx("whistle", fall_whistle(1.6), 2.65, 0.15, 0.6)
sfx("crash", crash_boom(R()), HOOK_CRASH_T, 0.2, 1.0)
sfx("whoosh", X.whoosh(0.8, R(), peak=0.45), FLASH_T - 0.35, 0.0, 0.75)
cue(HOOK_CRASH_T, "hook cabbage crash")

# Main launch: button click, ignition, climb roar, sputter, fall whistle, crash, stars
sfx("btn", X.clink(R(), f0=2200, dur=0.08), PRESS_T, -0.2, 0.85)
sfx("rocket", rocket_roar(STALL_T - IGNITE_T + 0.2, R()), IGNITE_T, 0.0, 0.95)
sfx("whoosh", X.whoosh(1.2, R(), peak=0.45, f_lo=180, f_hi=1400), LIFTOFF_T - 0.1, 0.0, 0.8)
sfx("sputter", X.rattle(0.55, R(), density=28, heavy=False), STALL_T, 0.0, 0.8)
sfx("whistle", fall_whistle(CRASH_T - APOGEE_T), APOGEE_T, 0.1, 0.65)
sfx("crash", crash_boom(R()), CRASH_T, 0.15, 1.2)
sfx("crash", I.cymbal(0.75, R(), dur=1.4), CRASH_T, 0.15, 0.55)
for k, m in enumerate([88, 91, 95, 91, 88]):
    sfx("stars", I.glock(F(m), 0.65, R(), dur=0.25), CRASH_T + 0.25 + k * 0.22, -0.2 + k * 0.1, 0.55)
cue(CRASH_T, "main crash + stars")

# Press mockery laughs
for tl in [37.5, 39.2, 41.5, 43.8]:
    sfx("crowd", X.babble(0.7, R(), 150, 1.1, rate=5.0, active=0.7), tl, 0.25, 0.45)

# Physics demo whoosh
sfx("whoosh", X.whoosh(1.1, R(), peak=0.45, f_lo=220, f_hi=1500), 56.0, 0.0, 0.75)

# Apollo 11 grand ignition & liftoff roar
sfx("rocket", rocket_roar(7.0, R()), APOLLO_IGNITE_T, 0.1, 1.05)
sfx("crash", I.timpani(F(48), 0.85, R(), dur=1.2), APOLLO_LIFT_T, 0.0, 0.85)
cue(APOLLO_LIFT_T, "Apollo 11 liftoff")

# =====================================================================================
# MIX (voice untouched, music = Lv - 8 LU + -3 dB word ducking, SFX = Lv - 14 LU)
# =====================================================================================
def load_voice():
    v, sr = read_wav(os.path.join(ROOT, "voice", "voice.wav"))
    v = v.mean(0)
    if sr != SR:
        g = np.gcd(sr, SR)
        v = signal.resample_poly(v, SR // g, sr // g)
    out = np.zeros(N)
    out[: min(N, len(v))] = v[:N]
    return st(out)

def ndimax(p, w):
    return maximum_filter1d(p, size=2 * w + 1, mode="nearest")

def limiter(x, ceil_db=-1.2, look=0.003, rel=0.08):
    c = dbg(ceil_db)
    peak = np.max(np.abs(x), axis=0)
    pk = ndimax(peak, ns(look))
    g = np.minimum(1.0, c / np.maximum(pk, 1e-9))
    a = np.exp(-1.0 / (rel * SR))
    gs = np.empty_like(g)
    cur = 1.0
    for i in range(len(g)):
        cur = g[i] if g[i] < cur else g[i] + (cur - g[i]) * a
        gs[i] = cur
    return x * gs

words = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))["words"]
def duck_curve(depth=-3.0, pre=0.08, post=0.15):
    g = np.zeros(N)
    for w in words:
        a, b = ns(max(0, w["start"] - pre)), ns(min(DUR, w["end"] + post))
        g[a:b] = 1
    k = max(1, ns(0.12))
    g = np.convolve(g, np.ones(k) / k, mode="same")
    return dbg(depth * g)

voice = load_voice()
Lv = integrated(voice)
hall = make_ir(1.4, 5, pre=0.016, hf=1.4)
music = sum(B.tr.values(), np.zeros((2, N)))
music = music + 0.22 * convolve_st(music.mean(0), hall)[:, :N]
music = hp(music, 35, 2)
music *= dbg((Lv - 8.0) - integrated(music))
music *= duck_curve(-3.0)[None, :]

# Brief silence gate before "Kami menyesali kesalahan tersebut" (71.5..72.1 s) for deadpan punchline
gate = np.ones(N)
ga, gb = ns(71.55), ns(72.05)
gate[ga:gb] = 0
gate[ns(71.35):ga] = np.linspace(1, 0, ga - ns(71.35))
music *= gate[None, :]

sfxbus = sum(S.values(), np.zeros((2, N)))
sfxbus = hp(sfxbus, 28, 2)
sfxbus *= dbg((Lv - 14.0) - integrated(sfxbus))

mix = limiter(voice + music + sfxbus, ceil_db=-1.2)
fi, fo = ns(0.02), ns(0.8)
mix[:, :fi] *= np.linspace(0, 1, fi)
mix[:, -fo:] *= np.linspace(1, 0, fo)

write_wav(os.path.join(OUT, "mix.wav"), mix)
write_wav(os.path.join(OUT, "stem_voice.wav"), voice)
write_wav(os.path.join(OUT, "stem_music.wav"), music)
write_wav(os.path.join(OUT, "stem_sfx.wav"), sfxbus)

rep = {
    "voice_LUFS": round(Lv, 2),
    "music_LUFS": round(integrated(music), 2),
    "sfx_LUFS": round(integrated(sfxbus), 2),
    "mix_LUFS": round(integrated(mix), 2),
    "mix_dBTP": round(float(true_peak(mix)), 2),
    "seconds": round(N / SR, 2),
}
with open(os.path.join(OUT, "cues.md"), "w", encoding="utf-8") as f:
    f.write("# Goddard & Apollo 11 - Sound Cues\n\n")
    for t_, w in sorted(cues):
        f.write(f"- {t_:6.2f} s  {w}\n")
    f.write("\n## Loudness\n\n" + json.dumps(rep, indent=1) + "\n")
print(json.dumps(rep))
