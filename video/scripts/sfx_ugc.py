"""Sounds of the lo-fi ad, made from scratch: tap, lock click, footsteps, wind, camera. No music.
python3 scripts/sfx_ugc.py  -> public/assets/ugc/sound.wav"""
import os
import wave

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
FPS = 30
rng = np.random.default_rng(3)
T = lambda d: np.arange(int(d * SR)) / SR


def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], 'bandpass', fs=SR, output='sos'), x)


def ends(x, a=.002, b=.02):
    x = x.copy()
    n, m = int(a * SR), int(b * SR)
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m)
    return x


def noise(d, lo, hi, fall):
    t = T(d)
    return band(rng.normal(size=len(t)), lo, hi) * np.exp(-t * fall)


def tap():
    t = T(.06)
    return ends(np.sin(2 * np.pi * (850 * t - 2600 * t * t)) * np.exp(-t * 90) + .6 * noise(.06, 1500, 6000, 120), .001, .01)


def click(low):  # the lock snapping shut
    x = np.zeros(int(.4 * SR))
    for at, gain in ((0, .9), (.07, 1.0)):
        i = int(at * SR)
        n = noise(.05, 1800, 7000, 140)
        t = T(.05)
        x[i:i + len(n)] += gain * (n + .5 * np.sin(2 * np.pi * 2300 * t) * np.exp(-t * 130))
    t = T(.3)
    i = int(.07 * SR)
    x[i:i + len(t)] += low * np.sin(2 * np.pi * 95 * t) * np.exp(-t * 22)
    return ends(x, .001, .05)


def shutter():
    x = np.zeros(int(.2 * SR))
    for at in (0, .075):
        i = int(at * SR)
        n = noise(.05, 1200, 9000, 75)
        x[i:i + len(n)] += n
    return ends(x, .001, .02)


def step():  # a shoe on wet pavement
    x = np.zeros(int(.22 * SR))
    t = T(.1)
    x[:len(t)] += .8 * np.sin(2 * np.pi * (110 * t - 250 * t * t)) * np.exp(-t * 45)
    n = noise(.2, 700, 6500, 28)
    x[:len(n)] += .55 * n
    return ends(x, .002, .03)


def wind(d):
    t = T(d)
    body = band(rng.normal(size=len(t)), 90, 700) + .25 * band(rng.normal(size=len(t)), 700, 2600)
    gust = .65 + .25 * np.sin(2 * np.pi * .43 * t + 1) + .1 * np.sin(2 * np.pi * 1.7 * t)
    return ends(body * gust, .03, .12)


total = 15.0
left = np.zeros(int(total * SR))


def put(frame, sound, gain):
    i = int(frame / FPS * SR)
    left[i:i + len(sound)] += gain * sound[:len(left) - i]


# A quiet room at night, then wind outside.
put(0, ends(band(rng.normal(size=int(2 * SR)), 60, 400), .05, .1), .012)
put(150, wind(4.0), .15)
put(270, wind(1.3), .10)
put(360, wind(1.6), .12)

put(33, click(1.1), .75)
for frame in (101, 321):
    put(frame, tap(), .6)
for frame in (286, 303):
    put(frame, shutter(), .55)
# The walking shots bounce every 16.5 frames, the feet land on the same beat.
for n in range(9, 30):
    frame = n * 16.5
    if 150 <= frame < 192 or 234 <= frame < 270:
        put(frame, step(), .5)
    elif 360 <= frame < 405:
        put(frame, step(), .25)

left = np.tanh(left * 1.1)
left *= .84 / max(np.abs(left).max(), 1e-9)
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ugc', 'sound.wav')
with wave.open(out, 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((left * 32767).astype(np.int16).tobytes())
print('ok', out)
