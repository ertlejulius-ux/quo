import type { ReactNode } from 'react';
import { Audio, interpolate, OffthreadVideo, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';

import { asset, c, DISPLAY, H, W } from './theme';
import { clamp, Dots, Fill, inOut, Lines, LockPage, Pages, Phone, Photo, Shade, Shot, Stage, Touch, tween, usePop } from './ui';
import { Sky, Walk } from './Walk';

// 17.2 seconds at 30 frames. Every number below is a frame.
export const VIRAL_FRAMES = 516;
const T = { again: 62, more: 94, lock: 120, today: 174, walk: 230, photo: 290, selfie: 318, open: 344, town: 388, sunset: 414, end: 458 };

const Clip = ({ src, from = 0, style }: { src: string; from?: number; style?: React.CSSProperties }) => (
  <OffthreadVideo muted src={asset('video/' + src)} trimBefore={from} style={{ position: 'absolute', inset: 0, width: W, height: H, objectFit: 'cover', ...style }} />
);

// ---------- 0-2 s: "only a quick look", and three hours are gone ----------
function Hook() {
  const f = useCurrentFrame();
  const land = 42;
  const minutes = Math.round(interpolate(f, [12, land], [20 * 60 + 47, 23 * 60 + 47], { ...clamp, easing: inOut }));
  const clock = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
  const buzz = f >= land && f < land + 12 ? Math.sin((f - land) * 2.9) * 7 * (1 - (f - land) / 12) : 0;
  const split = f >= land && f < land + 6 ? [9, -13, 7, -5, 3, 0][f - land] : 0;
  const number = { position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center', fontFamily: DISPLAY, fontWeight: 500, fontSize: 236, letterSpacing: -9, lineHeight: 1, fontVariantNumeric: 'tabular-nums' } as const;
  return (
    <Fill style={{ transform: `translateX(${buzz}px) scale(${1.02 + f * 0.0007})` }}>
      <OffthreadVideo muted src={asset('video/scroll-hoodie.mp4')} style={{ position: 'absolute', left: -190, bottom: -60, width: 1460, height: 1176, maskImage: 'linear-gradient(180deg, transparent 0%, #000 34%)', WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 34%)' }} />
      <Lines mode="pop" at={0} y={290} size={138} weight={700} text={['Nur kurz', 'auf Insta.']} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 650 }}>
        {split ? <><div style={{ ...number, color: '#ff3b52', transform: `translateX(${split}px)`, mixBlendMode: 'screen' }}>{clock}</div><div style={{ ...number, color: '#27d7ff', transform: `translateX(${-split}px)`, mixBlendMode: 'screen' }}>{clock}</div></> : null}
        <div style={{ ...number, color: f >= land ? c.warm : c.muted, opacity: split ? 0.75 : 1 }}>{clock}</div>
      </div>
    </Fill>
  );
}

// ---------- The phone in space ----------
function Space({ children, rx = 0, ry = 0, rz = 0, x = 0, y = 0, scale = 1, blur = 0 }: { children: ReactNode; rx?: number; ry?: number; rz?: number; x?: number; y?: number; scale?: number; blur?: number }) {
  return (
    <Fill style={{ perspective: 2600, perspectiveOrigin: '50% 45%', filter: blur ? `blur(${blur}px)` : undefined }}>
      <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `translate(${x}px,${y}px) scale(${scale}) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)` }}>{children}</div>
    </Fill>
  );
}
const PHONE = 660;
const PHONE_X = (W - PHONE) / 2;

function LockAndChoose() {
  const f = useCurrentFrame(); // 0 = T.lock
  const enter = usePop(0, { stiffness: 260, damping: 26, mass: 1 });
  const today = T.today - T.lock;
  const turn = tween(f, today - 6, 22, 0, 1, inOut);
  const dive = tween(f, T.walk - T.lock - 9, 9, 0, 1, (t) => t * t * t);
  return (
    <Fill style={{ background: '#050606' }}>
      <Fill style={{ background: 'radial-gradient(closest-side, rgba(19,81,60,.85), rgba(19,81,60,0))', top: 500, bottom: -300, left: -300, right: -300, inset: undefined, opacity: enter * (1 - turn * 0.45) }} />
      <Space rx={(1 - enter) * 26} ry={interpolate(turn, [0, 1], [13, -11]) + f * 0.035} rz={interpolate(turn, [0, 1], [-2, 1.5])} y={(1 - enter) * 420 - dive * 260} scale={0.9 + enter * 0.1 + dive * 0.9} blur={dive * 14}>
        <Phone width={PHONE} time={f < today ? '23:47' : '17:32'} style={{ left: PHONE_X, top: 590 }}>
          <Pages pages={[{ at: 0, node: <LockPage /> }, { at: today, how: 'fade', node: <Shot src="today.png" /> }]} />
          <Touch at={today - 7} x={201} y={804} />
          <Touch at={today + 40} x={201} y={578} />
        </Phone>
      </Space>
      <Lines mode="pop" at={3} to={today - 1} y={266} size={104} weight={700} text={['Obliko sperrt', 'Insta und TikTok.']} />
      <Lines mode="pop" at={today + 2} to={T.walk - T.lock - 3} y={320} size={112} weight={700} text={['1. Quest wählen']} />
    </Fill>
  );
}

function WalkScene() {
  const f = useCurrentFrame();
  return (
    <Fill>
      <Walk start={4} dur={46} zoom={[1.75, 1.18]} />
      <Sky />
      <Fill style={{ background: '#050606', opacity: 1 - tween(f, 0, 6) }} />
      <Lines mode="pop" at={1} y={320} size={124} weight={700} text={['2. 300 m raus']} />
    </Fill>
  );
}

function Flash({ at }: { at: number }) {
  const f = useCurrentFrame();
  if (f < at || f > at + 7) return null;
  return <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: 0.9 * (1 - (f - at) / 7), zIndex: 4 }} />;
}

function PhotoAndOpen() {
  const f = useCurrentFrame(); // 0 = T.photo
  const enter = usePop(0, { stiffness: 300, damping: 28, mass: 1 });
  const selfie = T.selfie - T.photo, open = T.open - T.photo;
  const { fps } = useVideoConfig();
  const back = f < open ? 0 : spring({ frame: f - open, fps, config: { stiffness: 170, damping: 20, mass: 1 } });
  const glow = f < open ? 0 : 0.35 + 0.9 * Math.exp(-(f - open) / 11);
  return (
    <Fill style={{ background: '#050606' }}>
      <Fill style={{ background: `radial-gradient(closest-side, rgba(146,187,170,${0.32 * glow}), rgba(146,187,170,0))`, inset: undefined, top: 420, bottom: -200, left: -300, right: -300 }} />
      <Space ry={interpolate(enter, [0, 1], [-34, -12]) + f * 0.13 + back * 6} rx={(1 - enter) * 10} y={(1 - enter) * 260} scale={1.06 - back * 0.06 + (f >= open ? 0.035 * Math.exp(-(f - open) / 5) : 0)}>
        <Phone width={PHONE} time={f < open ? '17:51' : '17:52'} glow={glow} style={{ left: PHONE_X, top: 590 }}>
          <Pages pages={[{ at: 0, node: <Shot src="cam_back.png" /> }, { at: selfie, node: <Shot src="cam_front.png" /> }, { at: open, how: 'fade', node: <Shot src="success4.png" /> }]} />
          <Touch at={selfie - 4} x={201} y={793} />
          <Touch at={open - 4} x={201} y={793} />
          <Flash at={selfie - 2} />
          <Flash at={open - 2} />
        </Phone>
      </Space>
      <Lines mode="pop" at={2} to={open - 1} y={320} size={112} weight={700} text={['3. Foto + Selfie']} />
      <Lines mode="pop" at={open + 3} y={266} size={108} weight={700} text={['Dann geht Insta', 'wieder auf.']} />
    </Fill>
  );
}

function End() {
  const f = useCurrentFrame();
  const name = usePop(7);
  const row = (at: number) => ({ opacity: tween(f, at, 8), transform: `translateY(${(1 - tween(f, at, 12)) * 24}px)` });
  return (
    <Fill style={{ background: '#050606', textAlign: 'center' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 610 }}><Dots size={190} at={0} /></div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 850, fontFamily: DISPLAY, fontWeight: 600, fontSize: 176, letterSpacing: -7, lineHeight: 1, opacity: Math.min(1, name * 1.4), transform: `scale(${0.92 + name * 0.08})` }}>Obliko</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1078, fontFamily: DISPLAY, fontWeight: 600, fontSize: 70, letterSpacing: -1.8, ...row(13) }}>Jetzt in Wien &amp; Graz</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1240, display: 'flex', justifyContent: 'center', ...row(18) }}>
        <div style={{ background: c.onDeep, color: c.deep, fontWeight: 600, fontSize: 48, letterSpacing: -1, borderRadius: 32, padding: '28px 64px' }}>Link in Bio</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1420, fontSize: 34, color: c.muted, ...row(22) }}>Beta für iPhone, ab 18 Jahren</div>
    </Fill>
  );
}

export function OblikoViral() {
  return (
    <Stage>
      <Audio src={asset('sfx/viral.wav')} />
      <Sequence durationInFrames={T.again}><Hook /></Sequence>
      <Sequence from={T.again} durationInFrames={T.more - T.again}>
        <Clip src="scroll-bed.mp4" from={20} style={{ transform: 'scale(1.05)' }} /><Shade top={0.55} />
        <Lines mode="pop" at={0} y={330} size={128} weight={700} outline text={['Und dann', 'noch ein Reel.']} />
      </Sequence>
      <Sequence from={T.more} durationInFrames={T.lock - T.more}>
        <Clip src="scroll-bed.mp4" from={110} style={{ transform: 'scale(1.75) translate(-40px,60px)' }} /><Shade top={0.55} />
        <Lines mode="pop" at={0} y={330} size={128} weight={700} outline text={['Und', 'noch eins.']} />
      </Sequence>
      <Sequence from={T.lock} durationInFrames={T.walk - T.lock}><LockAndChoose /></Sequence>
      <Sequence from={T.walk} durationInFrames={T.photo - T.walk}><WalkScene /></Sequence>
      <Sequence from={T.photo} durationInFrames={T.town - T.photo}><PhotoAndOpen /></Sequence>
      <Sequence from={T.town} durationInFrames={T.sunset - T.town}>
        <Clip src="friends-town.mp4" from={6} style={{ transform: 'scale(1.03)' }} /><Shade top={0.35} />
      </Sequence>
      <Sequence from={T.sunset} durationInFrames={T.end - T.sunset}><Photo src="friends-sunset.jpg" dur={60} from={1.2} to={1.28} dy={150} /><Shade top={0.35} /></Sequence>
      <Sequence from={T.town} durationInFrames={T.end - T.town}>
        <Lines mode="pop" at={1} y={300} size={150} weight={700} outline text={['Erst raus,']} />
        <Lines mode="pop" at={T.sunset - T.town} y={462} size={150} weight={700} outline text={['dann Insta.']} />
      </Sequence>
      <Sequence from={T.end}><End /></Sequence>
    </Stage>
  );
}
