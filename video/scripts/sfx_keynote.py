"""The few quiet sounds of the keynote. No music. python3 scripts/sfx_keynote.py -> public/assets/sfx/keynote.wav"""
import os, re
from sfx import bell, flick, mix, shutter, thud, tick, whoosh

src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/remotion/Keynote.tsx')).read()
at, t = {}, 0.0  # where every scene starts, read from the film itself
for name, d in re.findall(r"\['([^']+)', ([\d.]+), (?:day|night), ", src[src.index('export const SCENES'):]):
    at[name] = t; t += round(float(d) * 30) / 30
f = 1 / 30


def sheet(x): return (x, whoosh(.4), .16)
def tap(x): return (x, tick(1.1), .3)


def chime(x, g=.13):
    return [(x, bell(659.3), g, -.1, .5), (x + .09, bell(987.8), g, .1, .5)]


e = [(at['Obliko'] + .2 + i * .05, tick(1.0 + i * .06), .14, (-1) ** i * .2) for i in range(8)]
e += [(at['Obliko'] + 1.6, thud(52), .22), tap(at['Sperre'] + 4.4)]
e += [(at['So geht es'] + (8 + i * 24) * f, whoosh(.5), .13, (i - 1) * .3) for i in range(3)]
h = at['Heute'] + 5 + 22 * f
e += [tap(h)] + [(h + .1 + i * .07, tick(1.5 - i % 3 * .2), .1, (-1) ** i * .2) for i in range(16)]
e += [(h + 1.3 + x, tick(1.2), .13) for x in (0, .12, .28, .5, .84)] + [(h + 2.6, bell(784), .09, 0, .5)]
e += chime(at['300 Meter'] + 3.75, .1)
k = at['Kamera']
e += [(k + 2.93, shutter(), .5), (k + 5.63, shutter(), .5)]
z = at['Zeit']
e += chime(z + .3) + [(z + 3.7 + (20 + i * 2.7) * f, tick(1.7), .07) for i in range(22)] + [(z + 3.7 + (20 + 85 + i * 3.8) * f, tick(1.7), .07) for i in range(12)]
e += chime(at['Hinweis'] + .55, .14)
w = at['Satz']
e += [sheet(w + .7)] + [(w + 1.7 + i * 2 * f, tick(1.25 + i * 7 % 5 * .05), .075, (i * 5 % 7 - 3) * .08) for i in range(1, 60)]
e += [tap(at['Komplett zu'] + 1.9), sheet(at['Woche'] + .4)]
e += [(at['Regeln'] + x, flick(.8), .09) for x in (1.05, 2.65, 4.25)] + [(at['Feed'] + x, flick(.8), .1) for x in (1.25, 2.85, 4.35)]
e += [(at['Karte'] + .8 + i * .5, tick(.8 + i * .07), .22, -.2 + i * .1) for i in range(5)] + [tap(at['Karte'] + 4.6)]
v = at['Events'] + 4.4
e += [(at['Events'] + 1.25, flick(.8), .09), (at['Events'] + 3.05, flick(.8), .09), tap(v + 26 * f), sheet(v + 27 * f), tap(v + 62 * f), tap(v + 98 * f)]
e += [(at['Teilen'] + (10 + i * 8) * f, whoosh(.4), .12, (i - 1) * .3) for i in range(3)] + [(at['Teilen'] + 4.35, whoosh(.45), .12)]
e += [(at['Ende'] + .4, thud(50), .2)] + chime(at['Ende'] + .7, .09)
mix('keynote.wav', t, e)
