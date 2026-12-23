import { Img, interpolate, useCurrentFrame } from 'remotion';

import { RADIUS_300M, route } from './route';
import { asset, c, TEXT } from './theme';
import { clamp, Fill, inOut, out, tween } from './ui';

const len: number[] = [0];
for (let i = 1; i < route.length; i++) len.push(len[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
const total = len[len.length - 1];
const at = (d: number): [number, number] => {
  const i = Math.max(1, len.findIndex((l) => l >= d));
  const t = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
  return [route[i - 1][0] + (route[i][0] - route[i - 1][0]) * t, route[i - 1][1] + (route[i][1] - route[i - 1][1]) * t];
};
const home = route[0];
const place = route[route.length - 1];
const airMeters = (p: [number, number]) => (Math.hypot(p[0] - home[0], p[1] - home[1]) / RADIUS_300M) * 300;
// How far along the way the 300 m circle is left behind.
export const LEAVES_AT = (() => { for (let d = 0; d <= total; d += 2) if (airMeters(at(d)) >= 300) return d / total; return 1; })();

const Up = ({ x, y, s, tilt, children }: { x: number; y: number; s: number; tilt: number; children: React.ReactNode }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: 0, height: 0, transform: `scale(${1 / s}) rotateX(${-tilt}deg)`, transformOrigin: '0 0', transformStyle: 'preserve-3d' }}>{children}</div>
);

// The walk to the Alte Donau, on a map drawn from real street data. The distance is the real one.
export function Walk({ start, dur, zoom = [1.5, 1.05] as [number, number] }: { start: number; dur: number; zoom?: [number, number] }) {
  const f = useCurrentFrame();
  const t = interpolate(f, [start, start + dur], [0, 1], { ...clamp, easing: inOut });
  const d = t * total;
  const me = at(Math.max(0.01, d));
  const ahead = at(Math.min(total, Math.max(0.01, d * 0.7 + total * 0.2)));
  const cam = [me[0] * 0.55 + ahead[0] * 0.45, me[1] * 0.55 + ahead[1] * 0.45];
  const s = interpolate(f, [0, start + dur], zoom, { ...clamp, easing: inOut });
  const tilt = 42;
  const free = airMeters(me) >= 300;
  let since = 0;
  if (free) { let q = f; while (q > start && airMeters(at(Math.max(0.01, interpolate(q, [start, start + dur], [0, 1], { ...clamp, easing: inOut }) * total))) >= 300) q--; since = f - q; }
  const line = `M${route.map((p) => p.join(' ')).join('L')}`;
  const ring = tween(f, 0, 14, 0, 1, out);
  return (
    <Fill style={{ background: '#1B1D1C', perspective: 1500, perspectiveOrigin: '50% 40%' }}>
      <div style={{ position: 'absolute', left: 540, top: 1130, width: 0, height: 0, transformStyle: 'preserve-3d', transform: `rotateX(${tilt}deg) scale(${s}) translate(${-cam[0]}px,${-cam[1]}px)` }}>
        <Img src={asset('map/kaisermuehlen.png')} style={{ position: 'absolute', left: 0, top: 0, width: 2000, height: 3000, maxWidth: 'none' }} />
        <svg width={2000} height={3000} viewBox="0 0 2000 3000" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
          <circle cx={home[0]} cy={home[1]} r={RADIUS_300M * ring} fill={free ? 'rgba(146,187,170,.05)' : 'rgba(146,187,170,.12)'} stroke={c.accent} strokeWidth={5} strokeDasharray="4 16" strokeLinecap="round" />
          {free && since < 26 ? <circle cx={me[0]} cy={me[1]} r={24 + since * 9} fill="none" stroke={c.onDeep} strokeWidth={5} opacity={1 - since / 26} /> : null}
          <path d={line} fill="none" stroke="rgba(255,255,250,.26)" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
          <path d={line} fill="none" stroke={c.onDeep} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${d} ${total * 2}`} />
          <circle cx={me[0]} cy={me[1]} r={26} fill={c.onDeep} />
          <circle cx={me[0]} cy={me[1]} r={17} fill={c.brand} />
        </svg>
        <Up x={home[0]} y={home[1]} s={s} tilt={tilt}>
          <div style={{ position: 'absolute', right: 48, bottom: -6, padding: '12px 22px', borderRadius: 16, background: c.surface, border: `1.5px solid ${c.line}`, fontFamily: TEXT, fontWeight: 600, fontSize: 32, whiteSpace: 'nowrap', opacity: interpolate(airMeters(me), [85, 120], [1, 0], clamp) }}>Zuhause</div>
        </Up>
        <Up x={place[0]} y={place[1]} s={s} tilt={tilt}>
          <svg width={74} height={92} viewBox="0 0 37 46" style={{ position: 'absolute', left: -37, top: -92, overflow: 'visible' }}>
            <path d="M18.5 45C12 36.5 2 28 2 17.5a16.5 16.5 0 1 1 33 0C35 28 25 36.5 18.5 45Z" fill={c.brand} stroke={c.onDeep} strokeWidth={2.5} />
            <circle cx={18.5} cy={17.5} r={6} fill={c.onDeep} />
          </svg>
        </Up>
      </div>
      <Meters value={Math.round(airMeters(me) / 5) * 5} free={free} since={since} />
      <div style={{ position: 'absolute', right: 40, bottom: 40, fontSize: 18, color: 'rgba(250,249,246,.5)' }}>© OpenStreetMap, Overture Maps</div>
    </Fill>
  );
}

// Keeps the captions readable: the far end of the map fades into the dark.
export const Sky = () => <Fill style={{ background: 'linear-gradient(180deg, #060707 0%, rgba(6,7,7,.94) 27%, rgba(6,7,7,0) 42%)' }} />;

function Meters({ value, free, since }: { value: number; free: boolean; since: number }) {
  const pop = free ? 1 + 0.06 * Math.max(0, 1 - since / 9) : 1;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 262, display: 'flex', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${pop})`, minWidth: 470, textAlign: 'center', padding: '20px 40px', borderRadius: 32, background: free ? c.brand : c.surface, border: `2px solid ${free ? c.accent : c.line}`, fontFamily: TEXT, fontWeight: 600, fontSize: 44, letterSpacing: -0.8, color: c.onDeep, fontVariantNumeric: 'tabular-nums' }}>
        {value} m von daheim
      </div>
    </div>
  );
}
