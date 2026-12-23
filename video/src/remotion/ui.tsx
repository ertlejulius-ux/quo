import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import {
  AbsoluteFill, continueRender, delayRender, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig,
} from 'remotion';

import { asset, c, DISPLAY, fontCss, H, SAFE_X, TEXT, W } from './theme';

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const out = Easing.bezier(0.22, 1, 0.36, 1);
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);
export const tween = (f: number, at: number, dur: number, from = 0, to = 1, easing = out) =>
  interpolate(f, [at, at + dur], [from, to], { ...clamp, easing });
export const POP = { stiffness: 400, damping: 28, mass: 1 };
export const usePop = (at: number, config = POP) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return f < at ? 0 : spring({ frame: f - at, fps, config });
};

// ---------- Stage ----------

export function Stage({ children }: { children: ReactNode }) {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    void Promise.all([`500 40px ${DISPLAY}`, `600 40px ${DISPLAY}`, `700 40px ${DISPLAY}`, `500 40px ${TEXT}`, `600 40px ${TEXT}`]
      .map((f) => document.fonts.load(f))).then(() => continueRender(handle));
  }, [handle]);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', overflow: 'hidden' }}>
      <style>{fontCss}</style>
      <div style={{ width: W, height: H, transform: 'scale(2)', transformOrigin: '0 0', position: 'absolute', fontFamily: TEXT, color: c.text }}>{children}</div>
    </AbsoluteFill>
  );
}

export const Fill = ({ children, style }: { children?: ReactNode; style?: CSSProperties }) => (
  <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', ...style }}>{children}</div>
);

// ---------- Text ----------

// Lines come up one after the other, and leave together. `outline` is for text on top of footage.
export function Lines({ text, at, to, y, size = 92, weight = 600, color = c.text, outline = false, align = 'center', stagger = 3, mode = 'calm', sub, subSize = 40 }: {
  text: string[]; at: number; to?: number; y: number; size?: number; weight?: number; color?: string; outline?: boolean;
  align?: 'center' | 'left'; stagger?: number; mode?: 'calm' | 'pop'; sub?: string; subSize?: number;
}) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (f < at || (to !== undefined && f >= to + 1)) return null;
  const leave = to === undefined ? 0 : tween(f, to - 6, 6, 0, 1, Easing.in(Easing.quad));
  const all = sub ? [...text, sub] : text;
  return (
    <div style={{ position: 'absolute', left: SAFE_X - 30, right: SAFE_X - 30, top: y, textAlign: align, opacity: 1 - leave, filter: leave ? `blur(${leave * 8}px)` : undefined }}>
      {all.map((line, i) => {
        const start = at + i * stagger;
        const p = mode === 'pop' ? (at === 0 ? 1 : spring({ frame: f - start, fps, config: POP })) : tween(f, start, 9);
        const shown = mode === 'pop' ? (at === 0 ? 1 : Math.min(1, (f - start + 1) / 3)) : p;
        const isSub = !!sub && i === all.length - 1;
        return (
          <div key={i} style={{
            fontFamily: isSub ? TEXT : DISPLAY, fontWeight: isSub ? 500 : weight, fontSize: isSub ? subSize : size,
            lineHeight: isSub ? 1.35 : 1.06, letterSpacing: isSub ? -0.4 : -size * 0.026, color: isSub ? c.muted : color, marginTop: isSub ? 22 : 0,
            opacity: Math.max(0, shown), filter: p < 0.98 ? `blur(${Math.max(0, (1 - p) * 10)}px)` : undefined,
            transform: mode === 'pop' ? `scale(${0.88 + 0.12 * p})` : `translateY(${(1 - p) * 26}px)`,
            whiteSpace: 'nowrap',
            ...(outline ? { WebkitTextStroke: `${isSub ? 6 : 9}px rgba(0,0,0,.92)`, paintOrder: 'stroke fill', color: '#fff' } : null),
          }}>{line}</div>
        );
      })}
    </div>
  );
}

// ---------- iPhone 17 Pro ----------

export const PT_W = 402;
export const PT_H = 874;
const RADIUS = 55;

function StatusBar({ time, light = '#fff' }: { time: string; light?: string }) {
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 62, color: light, zIndex: 5 }}>
      <div style={{ position: 'absolute', left: 30, width: 98, top: 22, textAlign: 'center', fontFamily: TEXT, fontWeight: 600, fontSize: 17, lineHeight: '22px', letterSpacing: -0.3, fontVariantNumeric: 'tabular-nums' }}>{time}</div>
      <svg width={78} height={14} viewBox="0 0 78 14" style={{ position: 'absolute', right: 34, top: 26 }} fill={light}>
        {[0, 1, 2, 3].map((i) => <rect key={i} x={i * 4.8} y={8 - i * 2.4} width={3.2} height={4.4 + i * 2.4} rx={0.9} />)}
        <path d="M33 3.1c2.6 0 5 1 6.8 2.7l1.2-1.3A11.6 11.6 0 0 0 33 1.3c-3.1 0-5.9 1.2-8 3.2l1.2 1.3A9.8 9.8 0 0 1 33 3.1Zm0 3.5c1.6 0 3.1.6 4.3 1.7l1.2-1.3A8 8 0 0 0 33 4.8a8 8 0 0 0-5.5 2.2l1.2 1.3A6.3 6.3 0 0 1 33 6.6Zm0 3.4c-.9 0-1.7.3-2.3.9L33 13.2l2.3-2.3c-.6-.6-1.4-.9-2.3-.9Z" />
        <rect x={49.5} y={1} width={24} height={12} rx={3.8} fill="none" stroke={light} strokeOpacity={0.4} />
        <rect x={51} y={2.5} width={18} height={9} rx={2.4} />
        <path d="M75 5v4c.8-.3 1.4-1.1 1.4-2S75.8 5.3 75 5Z" opacity={0.45} />
      </svg>
    </div>
  );
}

// `light`: the page behind the status bar is light, so clock and home bar are dark. `lift`: the shadow below the phone.
export function Phone({ width, children, time = '17:32', style, glow = 0, light = false, lift = '0 40px 90px rgba(0,0,0,.55)' }: { width: number; children: ReactNode; time?: string; style?: CSSProperties; glow?: number; light?: boolean; lift?: string }) {
  const s = width / (PT_W + 22);
  return (
    <div style={{ position: 'absolute', width, height: (PT_H + 22) * s, ...style }}>
    <div style={{ position: 'relative', width: PT_W + 22, height: PT_H + 22, zoom: s } as CSSProperties}>
      {/* buttons */}
      {[[-2.5, 168, 32], [-2.5, 232, 62], [-2.5, 308, 62], [PT_W + 21.5, 262, 100]].map(([x, y, h], i) => (
        <div key={i} style={{ position: 'absolute', left: x, top: y, width: 3.5, height: h, borderRadius: 2, background: '#8E9190' }} />
      ))}
      {/* aluminium rim, black border, glass */}
      <div style={{ position: 'absolute', inset: 0, borderRadius: RADIUS + 11, background: 'linear-gradient(105deg,#C9CCCB 0%,#7F8382 18%,#A9ADAC 50%,#6D7170 82%,#BFC3C2 100%)', boxShadow: glow ? `0 0 ${90 * glow}px ${26 * glow}px rgba(146,187,170,${0.38 * glow})` : lift }} />
      <div style={{ position: 'absolute', inset: 2.8, borderRadius: RADIUS + 8.5, background: '#050505' }} />
      <div style={{ position: 'absolute', left: 11, top: 11, width: PT_W, height: PT_H, borderRadius: RADIUS, overflow: 'hidden', background: c.bg, isolation: 'isolate' }}>
        {children}
        <StatusBar time={time} light={light ? '#0B0B0B' : '#fff'} />
        <div style={{ position: 'absolute', left: (PT_W - 125) / 2, top: 14, width: 125, height: 37, borderRadius: 19, background: '#000', zIndex: 6 }} />
        <div style={{ position: 'absolute', left: (PT_W - 140) / 2, bottom: 8, width: 140, height: 5, borderRadius: 3, background: light ? 'rgba(0,0,0,.86)' : 'rgba(255,255,255,.88)', zIndex: 9 }} />
      </div>
    </div>
    </div>
  );
}

export const Shot = ({ src, style }: { src: string; style?: CSSProperties }) => (
  <Img src={asset('screens/' + src)} style={{ position: 'absolute', left: 0, top: 0, width: PT_W, height: PT_H, ...style }} />
);

type Page = { at: number; node: ReactNode; how?: 'cut' | 'push' | 'up' | 'fade' };
// Pages change the way iOS does it: a push from the right, a sheet from below, or a fade.
export function Pages({ pages }: { pages: Page[] }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = pages.filter((p) => p.at <= f).slice(-2);
  return (
    <>
      {now.map((p, i) => {
        const top = i === now.length - 1;
        const next = top ? undefined : now[i + 1];
        const t = (q: Page) => (q.how === 'cut' || !q.how ? 1 : q.how === 'fade' ? tween(f, q.at, 8) : spring({ frame: f - q.at, fps, config: { stiffness: 260, damping: 30, mass: 1 } }));
        if (next && t(next) > 0.999) return null;
        const mine = top ? t(p) : 1;
        const gone = next && next.how === 'push' ? t(next) : 0;
        return (
          <div key={p.at} style={{
            position: 'absolute', inset: 0, opacity: top && p.how === 'fade' ? mine : 1,
            transform: top && p.how === 'push' ? `translateX(${(1 - mine) * PT_W}px)` : top && p.how === 'up' ? `translateY(${(1 - mine) * PT_H}px)` : gone ? `translateX(${-gone * 120}px)` : undefined,
          }}>{p.node}{gone ? <div style={{ position: 'absolute', inset: 0, background: '#000', opacity: gone * 0.35 }} /> : null}</div>
        );
      })}
    </>
  );
}

// A finger's touch, in points of the phone's screen.
export function Touch({ at, x, y }: { at: number; x: number; y: number }) {
  const f = useCurrentFrame();
  if (f < at - 7 || f > at + 12) return null;
  const p = tween(f, at - 7, 6);
  const press = tween(f, at - 1, 3) * (1 - tween(f, at + 3, 5));
  const gone = tween(f, at + 5, 7);
  return <div style={{ position: 'absolute', left: x - 24, top: y - 24, width: 48, height: 48, borderRadius: 24, zIndex: 8, background: 'rgba(255,255,255,.42)', boxShadow: '0 0 0 1px rgba(255,255,255,.5)', opacity: p * (1 - gone), transform: `scale(${1.25 - 0.35 * press - 0.25 * p + 0.35 * gone})` }} />;
}

// ---------- The lock page iOS shows in front of a closed app ----------
// Exactly what src/lib/lock/phone.ts sends to iOS: colours, lock symbol, texts and both buttons.
export function LockPage() {
  return (
    <div style={{ position: 'absolute', inset: 0, background: c.deep, textAlign: 'center' }}>
      <svg width={62} height={76} viewBox="0 0 62 76" style={{ position: 'absolute', left: (PT_W - 62) / 2, top: 268 }}>
        <path d="M15 34V22a16 16 0 0 1 32 0v12" fill="none" stroke={c.onDeep} strokeWidth={7} />
        <rect x={4} y={32} width={54} height={42} rx={9} fill={c.onDeep} />
      </svg>
      <div style={{ position: 'absolute', left: 24, right: 24, top: 372, fontFamily: DISPLAY, fontWeight: 600, fontSize: 25, letterSpacing: -0.4, color: c.onDeep }}>Erst raus, dann scrollen</div>
      <div style={{ position: 'absolute', left: 44, right: 44, top: 416, fontSize: 17, lineHeight: '23px', letterSpacing: -0.2, color: c.onDeepMuted }}>Mach eine Quest in Obliko, dann geht die App wieder auf.</div>
      <div style={{ position: 'absolute', left: 28, right: 28, bottom: 98, height: 52, borderRadius: 16, background: c.onDeep, color: c.deep, fontWeight: 600, fontSize: 17, lineHeight: '52px' }}>Okay</div>
      <div style={{ position: 'absolute', left: 28, right: 28, bottom: 52, color: c.onDeep, fontWeight: 500, fontSize: 17, lineHeight: '36px' }}>Quests ansehen</div>
    </div>
  );
}

// ---------- Brand ----------
// The dots from src/components/marks/RevealMark.tsx. `at` lets them appear one by one.
export function Dots({ size, at, color = c.accent }: { size: number; at: number; color?: string }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const order = [0, 1, 2, 5, 8, 7, 6, 3];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ overflow: 'visible' }}>
      {order.map((n, i) => {
        const row = Math.floor(n / 3), col = n % 3;
        const p = f < at + i * 1.5 ? 0 : spring({ frame: f - at - i * 1.5, fps, config: POP });
        return <rect key={n} x={col * 17.5} y={row * 17.5} width={13} height={13} rx={4} fill={color} opacity={((row + col) % 2 ? 0.42 : 1) * Math.min(1, p)} style={{ transform: `scale(${p})`, transformOrigin: `${col * 17.5 + 6.5}px ${row * 17.5 + 6.5}px` }} />;
      })}
    </svg>
  );
}

// Slow push on a still photo.
export function Photo({ src, from = 1, to = 1.08, dur, x = 0, y = 0, dy = 0 }: { src: string; from?: number; to?: number; dur: number; x?: number; y?: number; dy?: number }) {
  const f = useCurrentFrame();
  const t = Math.min(1, f / dur);
  return <Img src={asset('photo/' + src)} style={{ position: 'absolute', inset: 0, width: W, height: H, objectFit: 'cover', transform: `scale(${from + (to - from) * t}) translate(${x * t}px,${dy + y * t}px)` }} />;
}

export const Shade = ({ top = 0, bottom = 0, all = 0 }: { top?: number; bottom?: number; all?: number }) => (
  <Fill style={{ background: `linear-gradient(180deg, rgba(0,0,0,${top}) 0%, rgba(0,0,0,0) 46%, rgba(0,0,0,0) 58%, rgba(0,0,0,${bottom}) 100%), rgba(0,0,0,${all})` }} />
);
