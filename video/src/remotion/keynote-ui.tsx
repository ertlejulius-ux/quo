import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { AbsoluteFill, Easing, continueRender, delayRender, Img, useCurrentFrame } from 'remotion';

import { asset, DISPLAY, fontCss, TEXT } from './theme';
import { Dots, inOut, Phone, PT_H, PT_W, tween } from './ui';

// Everything is laid out in 1920 x 1080 and rendered with --scale=2, so the film is 3840 x 2160.
export const KW = 1920;
export const KH = 1080;
// All times in the scenes count in thirtieths of a second. The film itself runs at 60, so the scenes also get half steps.
export const s = (seconds: number) => Math.round(seconds * 30);

export const day = { bg: '#FFFFFF', text: '#111110', muted: '#74746F', line: '#E4E3DE', tile: '#F4F3EF', green: '#13513C' };
export const night = { bg: '#000000', text: '#FFFFFF', muted: '#92928C', line: '#2B2B29', tile: '#151514', green: '#92BBAA' };
export type Look = typeof day;

export function KStage({ children }: { children: ReactNode }) {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    void Promise.all([`500 40px ${DISPLAY}`, `600 40px ${DISPLAY}`, `500 40px ${TEXT}`, `600 40px ${TEXT}`].map((f) => document.fonts.load(f))).then(() => continueRender(handle));
  }, [handle]);
  return <AbsoluteFill style={{ background: '#000', fontFamily: TEXT, overflow: 'hidden' }}><style>{fontCss}</style>{children}</AbsoluteFill>;
}

// ---------- Text ----------

const enter = (f: number, at: number, to?: number) => {
  const p = tween(f, at, 22), q = to === undefined ? 0 : tween(f, to - 9, 9, 0, 1, inOut);
  return { opacity: p * (1 - q), transform: `translateY(${(1 - p) * 26 - q * 14}px)`, willChange: 'transform' };
};

// A statement and one grey thought below it. Comes up softly, leaves before the next one.
export function Say({ look, at = 0, to, title, text, eyebrow, x = 170, y = KH / 2, width = 800, size = 94, small = 34, align = 'left' }: {
  look: Look; at?: number; to?: number; title: string[]; text?: string[]; eyebrow?: string; x?: number; y?: number; width?: number; size?: number; small?: number; align?: 'left' | 'center';
}) {
  const f = useCurrentFrame();
  if (f < at || (to !== undefined && f > to)) return null;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width, transform: 'translateY(-50%)', textAlign: align }}>
      {eyebrow ? <div style={{ fontWeight: 600, fontSize: 27, letterSpacing: -0.3, color: look.green, marginBottom: 20, ...enter(f, at, to) }}>{eyebrow}</div> : null}
      {title.map((line, i) => (
        <div key={i} style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: size, lineHeight: 1.07, letterSpacing: -size * 0.024, color: look.text, whiteSpace: 'nowrap', ...enter(f, at + i * 4, to) }}>{line}</div>
      ))}
      {text ? (
        <div style={{ marginTop: size * 0.36, ...enter(f, at + title.length * 4 + 5, to) }}>
          {text.map((line, i) => <div key={i} style={{ fontWeight: 500, fontSize: small, lineHeight: 1.42, letterSpacing: -small * 0.014, color: look.muted, whiteSpace: 'nowrap' }}>{line}</div>)}
        </div>
      ) : null}
    </div>
  );
}

// ---------- Phone ----------

export const Pic = ({ src, style }: { src: string; style?: CSSProperties }) => (
  <Img src={asset('keynote/' + src + '.webp')} style={{ position: 'absolute', left: 0, top: 0, width: PT_W, height: PT_H, ...style }} />
);

// A page that was filmed frame by frame, 60 pictures a second.
export function Reel({ dir, count, at = 0, style }: { dir: string; count: number; at?: number; style?: CSSProperties }) {
  const f = useCurrentFrame();
  const i = Math.max(0, Math.min(count - 1, Math.round((f - at) * 2)));
  return <Pic src={`${dir}/${String(i).padStart(3, '0')}`} style={style} />;
}

// A long page as one picture that really scrolls. Moves: [start, length, how far down]. `top`: where the scrolling part begins.
export function Scroll({ name, h, top, moves, bar }: { name: string; h: number; top: number; moves: [number, number, number][]; bar?: boolean }) {
  const f = useCurrentFrame();
  let y = 0;
  for (const [at, dur, to] of moves) y += (to - y) * tween(f, at, dur, 0, 1, flick);
  const src = asset(`keynote/${name}_tall.webp`);
  const pic = { position: 'absolute', left: 0, top: 0, width: PT_W, height: h } as const;
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}><Img src={src} style={{ ...pic, transform: `translateY(${-y}px)`, willChange: 'transform' }} /></div>
      <div style={{ position: 'absolute', left: 0, top: 0, width: PT_W, height: top, overflow: 'hidden', background: '#FAF9F6' }}>{top > 62 ? <Img src={src} style={pic} /> : null}</div>
      {bar ? <Img src={asset(`keynote/${name}_bar.webp`)} style={{ position: 'absolute', left: 14.333, top: 778.667, width: 373.333, height: 60.667, borderRadius: 30.3, boxShadow: '0 2px 10px rgba(20,24,22,.08)' }} /> : null}
    </>
  );
}
const flick = Easing.bezier(0.42, 0, 0.16, 1);
const glide = Easing.bezier(0.5, 0, 0.22, 1);

export type Pose = { at: number; x: number; y: number; k: number; dur?: number };
// Where the middle of the phone is and how big it is. Moves slowly from one place to the next.
export function pose(f: number, list: Pose[]) {
  let p = { x: list[0].x, y: list[0].y, k: list[0].k };
  for (const n of list.slice(1)) {
    const t = tween(f, n.at, n.dur ?? 46, 0, 1, glide);
    p = { x: p.x + (n.x - p.x) * t, y: p.y + (n.y - p.y) * t, k: p.k + (n.k - p.k) * t };
  }
  return p;
}

const BASE = 450; // phone width at k = 1, all of it fits the picture
const TALL = (BASE * (PT_H + 22)) / (PT_W + 22);
export const pt = BASE / (PT_W + 22);

export function KPhone({ poses, children, light, time, rise = 0, dark = false }: { poses: Pose[]; children: ReactNode; light?: boolean; time?: string; rise?: number; dark?: boolean }) {
  const f = useCurrentFrame();
  const p = pose(f, poses);
  // Drawn once at its biggest size and only made smaller from there. That way it glides between pixels instead of jumping from one to the next.
  const big = Math.max(...poses.map((q) => q.k));
  const r = rise < 0 ? 1 : tween(f, rise, 32);
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: BASE * big, height: TALL * big, willChange: 'transform', transformOrigin: '0 0', opacity: Math.min(1, r * 1.6), transform: `translate(${p.x - (BASE * p.k) / 2}px,${p.y - (TALL * p.k) / 2 + (1 - r) * 120}px) scale(${p.k / big})` }}>
      <Phone width={BASE * big} light={light} time={time} lift={dark ? '0 0 0 rgba(0,0,0,0)' : '0 34px 70px rgba(20,24,22,.20), 0 6px 18px rgba(20,24,22,.10)'}>{children}</Phone>
    </div>
  );
}
// y so that the point `py` of the phone's screen is in the middle of the picture.
export const focus = (py: number, k: number, cy = KH / 2) => cy - (py - PT_H / 2) * pt * k;

// An iOS sheet: comes up over the page, which gets darker.
export function Sheet({ at, to, page, children, bg }: { at: number; to?: number; page: ReactNode; children: ReactNode; bg: string }) {
  const f = useCurrentFrame();
  const up = tween(f, at, 20) * (to === undefined ? 1 : 1 - tween(f, to, 16, 0, 1, inOut));
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: '#000' }} />
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>{page}<div style={{ position: 'absolute', inset: 0, background: '#000', opacity: 0.3 * up }} /></div>
      {up > 0 ? <div style={{ position: 'absolute', left: 0, top: 66, width: PT_W, height: PT_H - 66, borderRadius: '38px 38px 0 0', overflow: 'hidden', background: bg, transform: `translateY(${(1 - up) * (PT_H - 60)}px)`, willChange: 'transform' }}>{children}</div> : null}
    </>
  );
}
export const SheetPic = ({ src, h = 808, style }: { src: string; h?: number; style?: CSSProperties }) => <Pic src={src} style={{ height: h, ...style }} />;

export function Fade({ at, to, children }: { at: number; to?: number; children: ReactNode }) {
  const f = useCurrentFrame();
  if (f < at || (to !== undefined && f > to + 12)) return null;
  return <div style={{ position: 'absolute', inset: 0, opacity: tween(f, at, 12, 0, 1, inOut) }}>{children}</div>;
}

// The dark German iOS keyboard. The key that is typed right now lights up.
export function Keyboard({ char }: { char?: string }) {
  const rows = ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnm'];
  const c = char?.toLowerCase();
  const w = (PT_W - 6) / 11;
  const Key = ({ k, x, y, width = w - 6 }: { k: string; x: number; y: number; width?: number }) => {
    const on = c !== undefined && (c === k || (c === ' ' && k === 'Leerzeichen'));
    return <div style={{ position: 'absolute', left: x, top: y, width, height: 43, borderRadius: 8, background: on ? '#A9A9AC' : k.length > 1 && k !== 'Leerzeichen' ? '#3A3A3C' : '#5C5C5F', color: '#fff', textAlign: 'center', lineHeight: '43px', fontSize: k.length > 1 ? 15 : 22, fontWeight: 500 }}>{k}</div>;
  };
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: PT_H - 66 - 473, background: '#262628' }}>
      {rows.map((r, j) => [...r].map((k, i) => <Key key={k} k={k} x={6 + i * w + (j === 2 ? w * 2 : 0)} y={12 + j * 55} />))}
      <Key k="⇧" x={6} y={122} width={w * 1.55 - 6} /><Key k="⌫" x={6 + w * 9.45} y={122} width={w * 1.55 - 6} />
      <Key k="123" x={6} y={177} width={w * 2.4 - 6} /><Key k="Leerzeichen" x={6 + w * 2.4} y={177} width={w * 6.2 - 6} /><Key k="Return" x={6 + w * 8.6} y={177} width={w * 2.4 - 6} />
    </div>
  );
}

// A finger on the screen: a soft grey dot that is readable on light and dark pages.
export function Tap({ at, x, y }: { at: number; x: number; y: number }) {
  const f = useCurrentFrame();
  if (f < at - 10 || f > at + 14) return null;
  const p = tween(f, at - 10, 9), press = tween(f, at - 2, 4) * (1 - tween(f, at + 3, 6)), gone = tween(f, at + 4, 9);
  return <div style={{ position: 'absolute', zIndex: 8, left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: 22, background: 'rgba(128,128,128,.42)', boxShadow: '0 0 0 1.5px rgba(255,255,255,.55), 0 2px 8px rgba(0,0,0,.18)', opacity: p * (1 - gone), transform: `scale(${1.25 - 0.25 * p - 0.18 * press + 0.3 * gone})` }} />;
}

export const Mark = Dots;
