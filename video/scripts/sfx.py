"""Sounds for both videos, made from scratch (no samples, no licence needed). python3 scripts/sfx.py  -> public/assets/sfx/*.wav"""
import os, wave
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR


def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], 'bandpass', fs=SR, output='sos'), x, axis=0)


def ends(x, a=.002, b=.02):
    x = x.copy(); n, m = int(a * SR), int(b * SR)
    x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m)
    return x


def tick(p=1.0):  # a light tap of the finger
    t = T(.07); return ends(np.sin(2 * np.pi * (900 * p - 3200 * t) * t) * np.exp(-t * 85) + .5 * band(rng.normal(size=len(t)), 1500, 6000) * np.exp(-t * 110), .001, .01)


def flick(d=.22):  # the screen scrolls
    t = T(d); return ends(band(rng.normal(size=len(t)), 500, 3600) * np.sin(np.pi * (t / d) ** .55) ** 2)


def whoosh(d=.45):
    t = T(d); x = rng.normal(size=len(t)); q = t / d
    return ends(band(x, 180, 900) * np.sin(np.pi * q ** 1.6) ** 2 + .45 * band(x, 900, 4200) * np.sin(np.pi * q ** 2.4) ** 3, .01, .04)


def thud(f=46):
    t = T(.9); return ends(np.sin(2 * np.pi * (f * t + 3.2 * (1 - np.exp(-t / .04)))) * np.exp(-t * 6) + .1 * tick().sum() * 0, .001, .1)


def buzz():  # a phone vibrating on a table, two short bursts
    t = T(.42); g = ((t < .15) | ((t > .21) & (t < .38))).astype(float); g = np.convolve(g, np.ones(400) / 400, 'same')
    return ends((np.sign(np.sin(2 * np.pi * 158 * t)) * .5 + np.sin(2 * np.pi * 158 * t)) * g * .6)


def glitch():
    t = T(.16); x = rng.normal(size=len(t)); hold = np.repeat(x[::90], 90)[:len(t)]
    return ends(hold * (np.sin(2 * np.pi * 31 * t) > -.2) * np.exp(-t * 9) * .5, .001, .01)


def shutter():
    a, b = tick(1.5), tick(.8); x = np.zeros(int(.16 * SR)); n = band(rng.normal(size=int(.05 * SR)), 1800, 9000) * np.exp(-T(.05) * 70)
    x[:len(a)] += a; x[:len(n)] += n; i = int(.07 * SR); x[i:i + len(b)] += b; x[i:i + len(n)] += .8 * n
    return ends(x)


def bell(f, d=1.1):
    t = T(d); return ends(sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k) for m, a, k in ((1, 1, 5), (2, .3, 8), (3.01, .12, 13))), .004, .1)


def mix(name, seconds, events):
    n = int(seconds * SR); x = np.zeros((n + SR * 2, 2)); wet = np.zeros_like(x)
    for at, s, gain, *rest in events:
        pan, w = (rest + [0, .12])[0], (rest[1] if len(rest) > 1 else .12)
        i = int(max(0, at) * SR); st = np.stack([s * (1 - max(0, pan)), s * (1 + min(0, pan))], 1) * gain
        x[i:i + len(s)] += st[:len(x) - i]; wet[i:i + len(s)] += st[:len(x) - i] * w
    r = band(rng.normal(size=(SR, 2)), 250, 6000) * np.exp(-T(1.0) * 6.5)[:, None]; r /= np.sqrt((r ** 2).sum(0))
    y = x + np.stack([fftconvolve(wet[:, c], r[:, c])[:len(x)] for c in (0, 1)], 1)
    y = np.tanh(y[:n] * 1.1); y[-4800:] *= np.linspace(1, 0, 4800)[:, None]; y *= .7 / np.abs(y).max()
    out = os.path.join(os.path.dirname(__file__), '../public/assets/sfx', name)
    with wave.open(out, 'wb') as f:
        f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((y * 32767).astype('<i2').tobytes())
    print(name, seconds, 's')


def unlock(at, g=.3):
    return [(at, bell(659.3), g, -.1, .5), (at + .09, bell(987.8), g, .1, .5), (at, thud(52), .4)]


F = 1 / 30
viral = [(t * F, tick(1.3), .22, (-1) ** i * .2) for i, t in enumerate((14, 18, 21, 24, 26, 28, 30, 32, 34, 36, 38, 40))]
viral += [(42 * F, buzz(), .8), (42 * F, glitch(), .5), (42 * F, thud(), .7)]
viral += [(61 * F, flick(), .75, -.2), (77 * F, flick(.18), .5, .2), (93 * F, flick(), .8, .2), (107 * F, flick(.16), .5, -.2)]
viral += [(119 * F, thud(40), 1.0, 0, .25), (120 * F, tick(.7), .8), (167 * F, tick(), .7), (170 * F, whoosh(.35), .45), (214 * F, tick(), .75), (219 * F, whoosh(.45), .9)]
viral += [(t * F, tick(.55), .22, (-1) ** i * .3) for i, t in enumerate(range(238, 282, 5))]
viral += [(266 * F, bell(784, .7), .2, 0, .4), (284 * F, whoosh(.35), .8), (315 * F, shutter(), .8), (341 * F, shutter(), .8)] + unlock(344 * F)
viral += [(383 * F, whoosh(.36), .7), (388 * F, thud(44), .75, 0, .25), (414 * F, thud(38), .95, 0, .3), (454 * F, whoosh(.3), .5)]
viral += [((458 + i * 1.5) * F, tick(1 + i * .06), .25) for i in range(8)] + [(471 * F, bell(494, 1.4), .2, 0, .6), (471 * F, bell(740, 1.4), .12, 0, .6)]
mix('viral.wav', 516 / 30, viral)

ex = [(2.35, flick(), .5), (3.5, flick(.2), .35, .2), (4.4, flick(.2), .3, -.2), (5.6, tick(.7), .4), (5.6, thud(60), .3)]
ex += [(t, tick(), .6) for t in (8.9, 9.9, 10.8)] + [(t, tick(.6), .3) for t in (9.4, 10.4)] + [(11.85, flick(), .4), (15.15, whoosh(.6), .4)]
ex += [(19.75, thud(42), .7, 0, .25), (19.8, tick(.7), .5), (23.7, tick(), .6), (31.2, tick(), .6), (31.35, whoosh(.5), .6)]
ex += [(32.7 + i * .36, tick(.55), .16, (-1) ** i * .3) for i in range(14)] + [(35.7, bell(784, .8), .16, 0, .4), (39.15, whoosh(.45), .5)]
ex += [(40.97, shutter(), .6), (42.77, shutter(), .6), (46.9, tick(), .6)] + unlock(47.2, .22)
q = np.linspace(0, 1, 44); passed = lambda k: 52 + 2.2 * (1 - (1 - k / 8) ** (1 / 3))
ex += [(passed(k), tick(1.7), .3) for k in range(1, 8)] + [(54.1, tick(1.7), .3)]
ex += [(56.05, whoosh(.35), .3), (58.4, tick(), .55), (60.9, flick(.5), .25), (62.2, flick(.5), .3), (63.4, flick(.4), .2), (66.05, whoosh(.6), .4)]
ex += [(71.15, thud(50), .35), (72.8, tick(), .55), (76, tick(1.3), .5), (76, bell(880, .7), .16, 0, .4), (78.15, flick(.2), .3), (81.5, thud(42), .6, 0, .3)]
ex += [(81.8 + i * .05, tick(1 + i * .06), .2) for i in range(8)] + [(82.1, bell(494, 1.6), .16, 0, .6), (82.1, bell(740, 1.6), .1, 0, .6)]
mix('explainer.wav', 88, ex)
