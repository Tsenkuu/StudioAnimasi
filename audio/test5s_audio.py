# 5-second soundtrack + SFX for "Balon Raksasa di Taman" (150 frames @ 30 fps)
import os
import numpy as np
from dsp import SR, ns, rng, pan, place, fades, dbg, integrated, true_peak, bp, lp, st, write_wav
import instruments as I
import sfx_gen as X

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

DUR = 5.0
N = ns(DUR)
F = I.m2f
R0 = rng(555)
def R():
    return rng(int(R0.integers(1 << 30)))

LIFT_T, POP_T, LAND_T = 1.5, 3.5, 4.05
mix_bus = np.zeros((2, N))
def add(x, t, p=0.0, g=1.0):
    place(mix_bus, pan(x, p) if np.ndim(x) == 1 else x, t, g)

# Cheerful 5s glockenspiel + pizzicato tune
for k, m in enumerate([72, 76, 79, 84, 79, 84, 88]):
    add(I.glock(F(m), 0.75, R(), dur=0.45), k * 0.45, -0.15, 0.5)
    add(I.pluck(F(m - 12), 0.8, R(), dur=0.45), k * 0.45, 0.15, 0.45)

# Rising pitch whistle while floating up (1.5 .. 3.45 s)
t_up = np.arange(ns(1.95)) / SR
freq_up = 420 * (2.2 ** (t_up / 1.95))
add(fades(np.sin(2 * np.pi * np.cumsum(freq_up) / SR) * 0.35, 0.05, 0.05), LIFT_T, 0.0, 0.65)

# Balloon POP at 3.5 s!
t_pop = np.arange(ns(0.25)) / SR
pop_snd = fades(bp(R().standard_normal(len(t_pop)), 300, 4500, 1) * np.exp(-t_pop / 0.025) * 1.4, 0.0005, 0.02)
add(pop_snd, POP_T, 0.0, 1.3)

# Falling whistle (3.55 .. 4.05 s)
t_dn = np.arange(ns(0.5)) / SR
freq_dn = 950 * (0.3 ** (t_dn / 0.5))
add(fades(np.sin(2 * np.pi * np.cumsum(freq_dn) / SR) * 0.45, 0.02, 0.02), 3.55, 0.0, 0.65)

# Grass plop + dizzy stars chime (4.05 s)
t_th = np.arange(ns(0.4)) / SR
thump = fades(np.sin(2 * np.pi * np.cumsum(120 * np.exp(-t_th / 0.07) + 45) / SR) * np.exp(-t_th / 0.12), 0.001, 0.05)
add(thump, LAND_T, 0.0, 1.1)
for k, m in enumerate([88, 91, 95, 91]):
    add(I.glock(F(m), 0.7, R(), dur=0.25), LAND_T + 0.12 + k * 0.16, -0.2 + k * 0.13, 0.55)

# Normalize & limit
cur = integrated(mix_bus)
if np.isfinite(cur) and cur > -70:
    mix_bus *= dbg(-16.0 - cur)
c = dbg(-1.2)
mix_bus = np.clip(mix_bus, -c, c)
mix_bus[:, :ns(0.02)] *= np.linspace(0, 1, ns(0.02))
mix_bus[:, -ns(0.3):] *= np.linspace(1, 0, ns(0.3))

out_wav = os.path.join(OUT, "test5s_mix.wav")
write_wav(out_wav, mix_bus)
print(f"Wrote {out_wav}: {DUR:.2f}s, {integrated(mix_bus):.1f} LUFS, {true_peak(mix_bus):.2f} dBTP")
