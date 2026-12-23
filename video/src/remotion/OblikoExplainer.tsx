import { Hourglass } from 'lucide-react';
import QRCode from 'qrcode';
import { useMemo } from 'react';
import { Audio, Img, interpolate, OffthreadVideo, Sequence, useCurrentFrame } from 'remotion';

import { type Cue, cues } from './cues';
import { asset, c, DISPLAY, FPS, H, SAFE_X, TEXT, W } from './theme';
import { clamp, Dots, Fill, inOut, LockPage, out, Pages, Phone, Photo, PT_H, PT_W, Shade, Shot, Stage, Touch, tween } from './ui';
import { Sky, Walk } from './Walk';

export const EXPLAINER_FRAMES = 88 * FPS;
const s = (seconds: number) => Math.round(seconds * FPS);
// The QR code opens the public page. Put the App Store or TestFlight link here once people can load the app.
export const START_URL = 'https://ertlejulius-ux.github.io/obliko/';

const Clip = ({ src, from = 0, style }: { src: string; from?: number; style?: React.CSSProperties }) => (
  <OffthreadVideo muted src={asset('video/' + src)} trimBefore={from} style={{ position: 'absolute', inset: 0, width: W, height: H, objectFit: 'cover', ...style }} />
);

// ---------- Captions ----------
const onFootage = (cue: Cue) => cue.from < 5.2 || (cue.from > 11.8 && cue.from < 19.7) || cue.lines[0].startsWith('Wir wollen');
const big = (cue: Cue) => Math.min(cue.lines.length === 1 ? 128 : 92, (W - 2 * SAFE_X) / (Math.max(...cue.lines.map((l) => l.length)) * 0.49));

function Caption({ cue }: { cue: Cue }) {
  const f = useCurrentFrame() - s(cue.from);
  const end = s(cue.to) - s(cue.from);
  if (f < 0 || f >= end) return null;
  const size = big(cue);
  const leave = tween(f, end - 6, 6);
  const outline = onFootage(cue);
  return (
    <div style={{ position: 'absolute', left: SAFE_X, right: SAFE_X, top: cue.chapter ? 338 : 300, textAlign: 'center', opacity: 1 - leave }}>
      {cue.lines.map((line, i) => {
        const p = cue.from === 0 ? 1 : tween(f, i * 4, 8);
        return (
          <div key={i} style={{
            fontFamily: DISPLAY, fontWeight: 600, fontSize: size, lineHeight: 1.1, letterSpacing: -size * 0.024, whiteSpace: 'nowrap',
            display: 'flex', justifyContent: 'center',
            opacity: p, transform: `translateY(${(1 - p) * 22}px)`, filter: p < 0.98 ? `blur(${(1 - p) * 8}px)` : undefined,
            ...(outline ? { WebkitTextStroke: '7px rgba(0,0,0,.85)', paintOrder: 'stroke fill', color: '#fff' } : null),
          }}>{line}</div>
        );
      })}
    </div>
  );
}

const chapters = cues.filter((q, i) => q.chapter && q.chapter !== cues[i - 1]?.chapter).map((q) => ({
  name: q.chapter!, from: q.from, to: cues.filter((x) => x.chapter === q.chapter).at(-1)!.to,
}));
function Chapter({ name, from, to }: { name: string; from: number; to: number }) {
  const f = useCurrentFrame();
  const p = tween(f, s(from), 8) * (1 - tween(f, s(to) - 6, 6));
  if (p === 0) return null;
  const [number, title] = name.split('  ');
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 254, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, opacity: p, fontWeight: 600, fontSize: 36, letterSpacing: -0.6, color: c.accent }}>
      <span style={{ width: 52, height: 52, borderRadius: 26, background: c.brand, color: c.onDeep, textAlign: 'center', lineHeight: '52px', fontSize: 30 }}>{number}</span>
      <span>{title}</span>
    </div>
  );
}

// ---------- 5-12 s: a time limit that is gone after one tap ----------
function Limit() {
  const f = useCurrentFrame();
  const taps = [s(8.9) - s(5.2), s(9.9) - s(5.2), s(10.8) - s(5.2)];
  const last = [...taps].reverse().find((t) => f >= t);
  const up = last === undefined ? tween(f, 12, 14) : f < last + 9 ? 1 - tween(f, last + 1, 7, 0, 1, inOut) : last === taps[2] ? 0 : tween(f, last + 14, 9);
  const next = taps.find((t) => f < t + 6) ?? taps[2];
  const press = Math.max(0, 1 - Math.abs(f - next) / 4);
  return (
    <Fill>
      <OffthreadVideo muted src={asset('video/scroll-hoodie.mp4')} style={{ position: 'absolute', left: -190, bottom: -60, width: 1460, height: 1176, filter: `brightness(${1 - up * 0.5})`, maskImage: 'linear-gradient(180deg, transparent 0%, #000 34%)', WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 34%)' }} />
      <div style={{ position: 'absolute', left: 190, width: 700, top: 760, borderRadius: 56, background: '#232322', border: `2px solid ${c.line}`, padding: '56px 48px 48px', textAlign: 'center', opacity: up, transform: `translateY(${(1 - up) * 60}px) scale(${0.94 + up * 0.06})`, boxShadow: '0 40px 120px rgba(0,0,0,.6)' }}>
        <Hourglass size={92} color={c.muted} strokeWidth={1.6} />
        <div style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 58, letterSpacing: -1.4, marginTop: 26 }}>Zeitlimit erreicht</div>
        <div style={{ marginTop: 44, height: 108, borderRadius: 32, background: '#3A3A38', lineHeight: '108px', fontWeight: 600, fontSize: 40, letterSpacing: -0.8, transform: `scale(${1 - press * 0.04})`, filter: `brightness(${1 + press * 0.5})` }}>Ignorieren</div>
      </div>
    </Fill>
  );
}

// ---------- The phone ----------
const PHONE = 640;
type View = { at: number; scale: number; x: number; y: number }; // the point of the phone's screen that sits in the middle

function PhoneStage({ start, children, views, times, tilt = 6 }: { start: number; children: React.ReactNode; views: View[]; times: [number, string][]; tilt?: number }) {
  const f = useCurrentFrame();
  const enter = tween(f, 0, 20);
  const at = (key: 'scale' | 'x' | 'y') => views.reduce((v, q, i) => (i === 0 ? q[key] : v + (q[key] - v) * tween(f, s(q.at) - start, 26, 0, 1, inOut)), 0);
  const unit = PHONE / (PT_W + 22);
  const scale = at('scale');
  const ty = interpolate(at('y'), [0, PT_H], [0, PT_H * unit]);
  const time = [...times].reverse().find(([t]) => f >= s(t) - start)?.[1] ?? times[0][1];
  return (
    <Fill style={{ background: '#060707' }}>
      <Fill style={{ inset: undefined, left: -200, right: -200, top: 560, height: 1500, background: 'radial-gradient(closest-side, rgba(19,81,60,.55), rgba(19,81,60,0))' }} />
      {/* the phone never reaches into the caption */}
      <Fill style={{ inset: undefined, left: 0, right: 0, top: 560, bottom: 0, perspective: 2800, perspectiveOrigin: '50% 40%', maskImage: scale > 1.02 ? 'linear-gradient(180deg, transparent 0, #000 60px)' : undefined, WebkitMaskImage: scale > 1.02 ? 'linear-gradient(180deg, transparent 0, #000 60px)' : undefined }}>
        <div style={{ position: 'absolute', left: (W - PHONE) / 2, top: 30, width: PHONE, transformOrigin: `${(at('x') / PT_W) * PHONE}px ${ty}px`, transform: `translateY(${(1 - enter) * 160 + (scale - 1) * (640 - ty) }px) scale(${scale}) rotateY(${tilt * (1 - f / 900) * (2 - scale)}deg)`, opacity: enter }}>
          <Phone width={PHONE} time={time}>{children}</Phone>
        </div>
      </Fill>
    </Fill>
  );
}

// A take of the real app, one picture per step.
function Take({ dir, count, from, dur, ease = inOut }: { dir: string; count: number; from: number; dur: number; ease?: (t: number) => number }) {
  const f = useCurrentFrame();
  const i = Math.round(interpolate(f, [from, from + dur], [0, count - 1], { ...clamp, easing: ease }));
  return <Img src={asset(`screens/${dir}/${String(i).padStart(3, '0')}.jpg`)} style={{ position: 'absolute', left: 0, top: 0, width: PT_W, height: PT_H }} />;
}

function Flash({ at }: { at: number }) {
  const f = useCurrentFrame();
  if (f < at || f > at + 8) return null;
  return <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: 0.85 * (1 - (f - at) / 8), zIndex: 4 }} />;
}

function Choose() {
  const a = s(19.8), r = (t: number) => s(t) - a;
  return (
    <PhoneStage start={a} times={[[0, '23:47'], [24, '17:32']]} views={[{ at: 0, scale: 1, x: 201, y: 437 }, { at: 27.6, scale: 1.16, x: 201, y: 600 }]}>
      <Pages pages={[{ at: 0, node: <LockPage /> }, { at: r(24), how: 'fade', node: <Shot src="today.png" /> }]} />
      <Touch at={r(23.7)} x={201} y={804} />
      <Touch at={r(31.2)} x={201} y={578} />
    </PhoneStage>
  );
}

function Proof() {
  const a = s(39.4), r = (t: number) => s(t) - a;
  return (
    <PhoneStage start={a} tilt={-6} times={[[0, '17:51'], [47.1, '17:52'], [51.3, '18:04'], [56.1, '12:10'], [60, '20:15']]}
      views={[{ at: 0, scale: 1, x: 201, y: 437 }, { at: 43.4, scale: 1.12, x: 201, y: 640 }, { at: 46.9, scale: 1, x: 201, y: 437 }, { at: 51.5, scale: 1.14, x: 201, y: 480 }, { at: 55.8, scale: 1, x: 201, y: 437 }]}>
      <Pages pages={[
        { at: 0, node: <Shot src="cam_back.png" /> },
        { at: r(41.1), node: <Shot src="cam_front.png" /> },
        { at: r(42.9), how: 'fade', node: <Shot src="review.png" /> },
        { at: r(47.1), how: 'push', node: <Shot src="success4.png" /> },
        { at: r(51.2), how: 'fade', node: <Take dir="wheel-scroll" count={44} from={r(52)} dur={s(2.2)} ease={(t) => t} /> },
        { at: r(56.1), how: 'up', node: <Shot src="week.png" /> },
        { at: r(60), how: 'fade', node: <Take dir="feed-scroll" count={48} from={r(60.8)} dur={s(3.4)} /> },
      ]} />
      <Touch at={r(41)} x={201} y={793} />
      <Touch at={r(42.8)} x={201} y={793} />
      <Touch at={r(46.9)} x={201} y={800} />
      <Touch at={r(58.4)} x={201} y={520} />
      <Flash at={r(41)} />
      <Flash at={r(42.8)} />
    </PhoneStage>
  );
}

function Together() {
  const a = s(71.2), r = (t: number) => s(t) - a;
  const f = useCurrentFrame();
  const pin = r(76);
  return (
    <PhoneStage start={a} times={[[0, '18:20']]} views={[{ at: 0, scale: 1, x: 201, y: 437 }, { at: 75, scale: 1.12, x: 260, y: 420 }, { at: 78.1, scale: 1, x: 201, y: 437 }]}>
      <Pages pages={[
        { at: 0, node: <Shot src="feed.png" /> },
        { at: r(72.9), how: 'fade', node: <Shot src="feed_group.png" /> },
        { at: r(74.8), how: 'fade', node: <><Shot src="map3.png" />{f >= pin ? <Shot src="map4.png" style={{ clipPath: `circle(${tween(f, pin, 14, 0, 640, out)}px at 316px 352px)` }} /> : null}</> },
        { at: r(78.2), how: 'fade', node: <Shot src="events.png" /> },
      ]} />
      <Touch at={r(72.8)} x={337} y={152} />
    </PhoneStage>
  );
}

function WalkScene() {
  const f = useCurrentFrame();
  return (
    <Fill>
      <Walk start={s(0.9)} dur={s(5.2)} zoom={[1.7, 1.15]} />
      <Sky />
      <Fill style={{ background: '#060707', opacity: 1 - tween(f, 0, 10) }} />
    </Fill>
  );
}

// ---------- End ----------
function Qr({ size }: { size: number }) {
  const { path, n } = useMemo(() => {
    const m = QRCode.create(START_URL, { errorCorrectionLevel: 'M' }).modules;
    let d = '';
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(x, y)) d += `M${x} ${y}h1v1h-1z`;
    return { path: d, n: m.size };
  }, []);
  return <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges"><path d={path} fill={c.deep} /></svg>;
}

function End() {
  const f = useCurrentFrame();
  const row = (at: number) => ({ opacity: tween(f, at, 9), transform: `translateY(${(1 - tween(f, at, 14)) * 26}px)` });
  return (
    <Fill style={{ background: '#060707', textAlign: 'center' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 36 }}>
        <Dots size={104} at={6} />
        <div style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 124, letterSpacing: -5, lineHeight: 1, ...row(12) }}>Obliko</div>
      </div>
      <div style={{ position: 'absolute', left: SAFE_X, right: SAFE_X, top: 752, fontFamily: DISPLAY, fontWeight: 600, fontSize: 60, letterSpacing: -1.5, lineHeight: 1.15, ...row(20) }}>Kostenlos starten<br />in Wien &amp; Graz</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 970, display: 'flex', justifyContent: 'center', ...row(28) }}>
        <div style={{ background: c.onDeep, borderRadius: 56, padding: 48, lineHeight: 0 }}><Qr size={420} /></div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1536, fontFamily: TEXT, fontWeight: 500, fontSize: 38, color: c.muted, ...row(36) }}>Beta für iPhone, ab 18 Jahren</div>
    </Fill>
  );
}

export function OblikoExplainer() {
  const part = (from: number, to: number) => ({ from: s(from), durationInFrames: s(to) - s(from) });
  return (
    <Stage>
      <Audio src={asset('sfx/explainer.wav')} />
      <Sequence {...part(0, 2.4)}><Photo src="suitcase.jpg" dur={s(2.6)} from={1.02} to={1.09} /><Shade top={0.6} /></Sequence>
      <Sequence {...part(2.4, 5.2)}><Clip src="scroll-bed.mp4" from={10} style={{ transform: 'scale(1.04)' }} /><Shade top={0.6} /></Sequence>
      <Sequence {...part(5.2, 11.9)}><Limit /></Sequence>
      <Sequence {...part(11.9, 15.3)}><Clip src="scroll-bed.mp4" from={96} style={{ transform: 'scale(1.4) translate(-30px,60px)' }} /><Shade top={0.65} all={0.15} /></Sequence>
      <Sequence {...part(15.3, 19.8)}><Photo src="alte-donau.jpg" dur={s(4.8)} from={1.12} to={1.02} /><Shade top={0.45} /></Sequence>
      <Sequence {...part(19.8, 31.6)}><Choose /></Sequence>
      <Sequence {...part(31.6, 39.4)}><WalkScene /></Sequence>
      <Sequence {...part(39.4, 66.2)}><Proof /></Sequence>
      <Sequence {...part(66.2, 71.2)}><Clip src="friends-tree.mp4" from={6} style={{ transform: 'scale(1.03)' }} /><Shade top={0.5} /></Sequence>
      <Sequence {...part(71.2, 81.6)}><Together /></Sequence>
      <Sequence {...part(81.6, 88)}><End /></Sequence>
      {chapters.map((q) => <Chapter key={q.name} {...q} />)}
      {cues.map((q) => <Caption key={q.from} cue={q} />)}
    </Stage>
  );
}
