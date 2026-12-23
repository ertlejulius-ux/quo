// The lo-fi 15 second ad. Laid out in 1080 x 1920, rendered with --scale=2 (2160 x 3840).
// Only the five photos and screens recorded from the real app. The lock screen is rebuilt
// from the texts and colours the app hands to iOS (src/lib/lock/phone.ts).
import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';

export const UGC_FRAMES = 450;

const art = (name: string) => staticFile('assets/ugc/' + name);
const fonts = [
  ['TikTok', 800, 'fonts/TikTokSans-ExtraBold.woff2'],
  ['ShieldText', 500, 'fonts/Inter-Medium.otf'],
  ['ShieldText', 600, 'fonts/Inter-SemiBold.otf'],
  ['ShieldText', 700, 'fonts/InterDisplay-Bold.otf'],
] as const;

function useFonts() {
  useState(() => {
    const handle = delayRender('ugc fonts');
    void Promise.all(fonts.map(async ([family, weight, file]) => {
      const face = new FontFace(family, `url("${staticFile(file)}")`, { weight: String(weight) });
      (document.fonts as unknown as { add(face: FontFace): void }).add(await face.load());
    })).then(() => continueRender(handle));
    return handle;
  });
}

// ---------- A screen inside a photo ----------

type Quad = [[number, number], [number, number], [number, number], [number, number]];
const PHOTO = 1080 / 941; // the photos are 941 x 1672

// The CSS matrix that puts a w x h box onto four corners.
function onto(w: number, h: number, quad: Quad) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]];
  const m: number[][] = [];
  quad.forEach(([X, Y], i) => {
    const [x, y] = src[i];
    m.push([x, y, 1, 0, 0, 0, -X * x, -X * y, X]);
    m.push([0, 0, 0, x, y, 1, -Y * x, -Y * y, Y]);
  });
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      for (let k = c; k < 9; k++) m[r][k] -= f * m[c][k];
    }
  }
  const [a, b, c, d, e, f, g, i] = m.map((row, n) => row[8] / row[n]);
  return `matrix3d(${a},${d},0,${g},${b},${e},0,${i},0,0,1,0,${c},${f},0,1)`;
}

const scaled = (quad: Quad) => quad.map(([x, y]) => [x * PHOTO, y * PHOTO]) as Quad;

const Screen: React.FC<{ w: number; h: number; quad: Quad; radius: number; blur: number; children: React.ReactNode }> = ({ w, h, quad, radius, blur, children }) => (
  <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: '0 0', transform: onto(w, h, scaled(quad)), borderRadius: radius, overflow: 'hidden', filter: `blur(${blur}px) brightness(.96)` }}>
    {children}
  </div>
);

const Photo: React.FC<{ name: string; style?: React.CSSProperties }> = ({ name, style }) => (
  <Img src={art(name)} style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, objectFit: 'cover', ...style }} />
);

// A hand holding a phone is never still.
const Handheld: React.FC<{ seed: number; step?: number; zoom?: number; origin?: string; children: React.ReactNode }> = ({ seed, step, zoom = 1, origin = '50% 50%', children }) => {
  const f = useCurrentFrame();
  const x = Math.sin(f * 0.23 + seed) * 7 + Math.sin(f * 0.61 + seed * 3) * 3;
  let y = Math.sin(f * 0.19 + seed * 2) * 8 + Math.sin(f * 0.47 + seed) * 3;
  const turn = Math.sin(f * 0.11 + seed) * 0.35;
  if (step) y += Math.abs(Math.sin((Math.PI * f) / step)) * -26 + 13;
  return (
    <AbsoluteFill style={{ transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(1.05)` }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: origin }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- Captions ----------

const outlined: React.CSSProperties = {
  fontFamily: 'TikTok', fontWeight: 800, color: '#fff', WebkitTextStroke: '16px #000', paintOrder: 'stroke fill',
  textAlign: 'center', lineHeight: 1.16, letterSpacing: -0.5,
};

const Caption: React.FC<{ from: number; y: number; lines: string[]; size?: number; color?: string }> = ({ from, y, lines, size = 92, color }) => {
  const f = useCurrentFrame();
  const pop = interpolate(f - from, [0, 3], [1.1, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: y, transform: `translateY(-50%) scale(${pop})` }}>
      {lines.map((line) => <div key={line} style={{ ...outlined, fontSize: size, color: color ?? '#fff' }}>{line}</div>)}
    </div>
  );
};

// The mark a screen recording shows where a finger lands.
const Touch: React.FC<{ at: number; x: number; y: number }> = ({ at, x, y }) => {
  const f = useCurrentFrame() - at;
  if (f < -4 || f > 8) return null;
  const s = interpolate(f, [-4, 0, 8], [1.5, 0.9, 1.15], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <div style={{ position: 'absolute', left: x - 55, top: y - 55, width: 110, height: 110, borderRadius: 55, background: 'rgba(255,255,255,.42)', border: '4px solid rgba(255,255,255,.85)', boxShadow: '0 4px 18px rgba(0,0,0,.35)', transform: `scale(${s})` }} />;
};

// Screens recorded from the app. They are 9:16 and fill the video.
const App: React.FC<{ name: string; zoom?: [number, number, number]; origin?: string }> = ({ name, zoom, origin = '50% 50%' }) => {
  const f = useCurrentFrame();
  const s = zoom ? interpolate(f, [zoom[0], zoom[0] + 40], [zoom[1], zoom[2]], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1;
  return (
    <AbsoluteFill style={{ backgroundColor: '#121212' }}>
      <Img src={art(name)} style={{ width: 1080, height: 1920, transform: `scale(${s})`, transformOrigin: origin }} />
    </AbsoluteFill>
  );
};

// ---------- 0-2 s: in bed ----------

const HOOK_QUAD: Quad = [[365.5, 721.5], [605.5, 759], [565, 1337], [273, 1308]];
const LOCK_AT = 33;

const Feed: React.FC = () => {
  const f = useCurrentFrame();
  const flick = (from: number, far: number) => far * interpolate(f, [from, from + 9], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  const y = 60 + flick(2, 520) + flick(13, 500) + flick(23, 520);
  const bar = (w: number) => <div style={{ width: w, height: 11, borderRadius: 6, background: '#4a4a4a' }} />;
  return (
    <AbsoluteFill style={{ backgroundColor: '#0c0c0c' }}>
      <div style={{ position: 'absolute', left: 0, top: -y, width: 393 }}>
        {['02_WALK.png', '05_FRIENDS.png', '04_POCKET.png', '03_DONAU.png', '05_FRIENDS.png'].map((name, i) => (
          <div key={i} style={{ paddingBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px' }}>
              <div style={{ width: 34, height: 34, borderRadius: 17, background: '#555' }} />{bar(110)}
            </div>
            <Img src={art(name)} style={{ width: 393, height: 430, objectFit: 'cover', objectPosition: i === 4 ? '50% 20%' : '50% 60%' }} />
            <div style={{ display: 'grid', gap: 9, padding: '14px 14px 0' }}>{bar(250)}{bar(170)}</div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Shield: React.FC = () => {
  const f = useCurrentFrame() - LOCK_AT;
  const pop = interpolate(f, [0, 4], [1.12, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: '#112D24', fontFamily: 'ShieldText', textAlign: 'center' }}>
      <AbsoluteFill style={{ transform: `scale(${pop})` }}>
        <svg width="70" height="86" viewBox="0 0 20 25" style={{ position: 'absolute', left: 161, top: 96 }}>
          <path d="M5 11V7a5 5 0 0 1 10 0v4" fill="none" stroke="#FFFFFA" strokeWidth="2.4" />
          <rect x="1.5" y="10.5" width="17" height="13" rx="2.6" fill="#FFFFFA" />
        </svg>
        <div style={{ position: 'absolute', top: 196, left: 20, right: 20, fontWeight: 700, fontSize: 33, lineHeight: 1.2, color: '#FFFFFA', letterSpacing: -0.6 }}>Erst raus,<br />dann scrollen</div>
        <div style={{ position: 'absolute', top: 292, left: 36, right: 36, fontWeight: 500, fontSize: 19, lineHeight: 1.45, color: '#C9C9C4' }}>Mach eine Quest in Obliko, dann geht die App wieder auf.</div>
        <div style={{ position: 'absolute', top: 690, left: 30, right: 30, height: 56, lineHeight: '56px', borderRadius: 15, background: '#FFFFFA', color: '#112D24', fontWeight: 600, fontSize: 20 }}>Okay</div>
        <div style={{ position: 'absolute', top: 766, left: 30, right: 30, color: '#FFFFFA', fontWeight: 600, fontSize: 18 }}>Quests ansehen</div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 126, bottom: 10, width: 141, height: 5, borderRadius: 3, background: '#FFFFFA' }} />
    </AbsoluteFill>
  );
};

// The notch is part of the phone in the photo, so it goes back on top.
const NOTCH = [[414, 712], [422, 740], [432, 752], [446, 756], [535, 770], [546, 766], [552, 756], [559, 734]];

const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const near = f >= 41; // a hard jump closer, like a phone camera zoom
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <Handheld seed={1} zoom={near ? 1.55 : 1} origin="522px 1175px">
        <Photo name="01_HOOK.png" />
        <Screen w={393} h={852} quad={HOOK_QUAD} radius={52} blur={1.1}>{f < LOCK_AT ? <Feed /> : <Shield />}</Screen>
        <Photo name="01_HOOK.png" style={{ clipPath: `polygon(${NOTCH.map(([x, y]) => `${x * PHOTO}px ${y * PHOTO}px`).join(',')})` }} />
        <Photo name="hook_hand.png" />
      </Handheld>
      <Caption from={0} y={near ? 300 : 420} lines={['POV: scrollen', 'ist zu.']} />
    </AbsoluteFill>
  );
};

// ---------- 2-5 s: pick one ----------

const Choice: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      {f < 101 ? <App name="app_today.png" zoom={[60, 1, 1.02]} origin="50% 15%" />
        : f < 108 ? <App name="app_today_press.png" zoom={[60, 1, 1.02]} origin="50% 15%" />
          : <App name="app_intro.png" zoom={[108, 1, 1.05]} />}
      <Touch at={101} x={540} y={1296} />
      <Caption from={f < 108 ? 60 : 108} y={f < 108 ? 1075 : 1420} lines={f < 108 ? ['eine quest.'] : ['eine quest.', 'los.']} />
    </>
  );
};

// ---------- 5-9 s: go ----------

export const STEP = 16.5;

const Meters: React.FC<{ value: number; y: number; done?: boolean }> = ({ value, y, done }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top: y, ...outlined, fontSize: 128, color: done ? '#7CE0A8' : '#fff', fontVariantNumeric: 'tabular-nums' }}>{value} m</div>
);

const Go: React.FC = () => {
  const f = useCurrentFrame();
  const count = (from: number, to: number, a: number, b: number) => Math.round(interpolate(f, [from, to], [a, b], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) / 10) * 10;
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {f < 192 ? (
        <>
          <Handheld seed={4} step={STEP}><Photo name="02_WALK.png" /></Handheld>
          <Meters value={count(150, 190, 0, 250)} y={1220} />
        </>
      ) : f < 234 ? (
        <>
          <App name="app_near.png" zoom={[192, 1.02, 1.07]} origin="30% 45%" />
          <Meters value={280} y={1420} />
        </>
      ) : (
        <>
          <Handheld seed={7} step={STEP} zoom={1.3} origin="45% 70%"><Photo name="02_WALK.png" /></Handheld>
          <Meters value={count(234, 248, 290, 310)} y={1220} done={f >= 244} />
        </>
      )}
      <Caption from={150} y={f >= 192 && f < 234 ? 430 : 470} lines={['300m von', 'zuhause.']} />
    </AbsoluteFill>
  );
};

// ---------- 9-12 s: proof ----------

const DONAU_QUAD: Quad = [[246, 671], [594.5, 637.5], [660, 1358], [313.5, 1384]];
export const SHOT_1 = 286;
export const SHOT_2 = 303;

const Flash: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame() - at;
  if (f < 0 || f > 4) return null;
  return <AbsoluteFill style={{ backgroundColor: '#fff', opacity: interpolate(f, [0, 4], [0.85, 0]) }} />;
};

const Proof: React.FC = () => {
  const f = useCurrentFrame();
  if (f < 297) {
    return (
      <AbsoluteFill style={{ backgroundColor: '#000' }}>
        <Handheld seed={9} zoom={1.12} origin="50% 58%">
          <Photo name="03_DONAU.png" />
          <Screen w={393} h={808} quad={DONAU_QUAD} radius={44} blur={1}><Img src={art('app_cam_phone.png')} style={{ width: 393, height: 808 }} /></Screen>
          <Photo name="donau_hand.png" />
        </Handheld>
        <Caption from={270} y={330} lines={['foto']} />
        <Flash at={SHOT_1} />
      </AbsoluteFill>
    );
  }
  if (f < 312) {
    return (
      <AbsoluteFill style={{ backgroundColor: '#000' }}>
        <Handheld seed={11} zoom={1.6} origin="68% 54%"><Photo name="04_POCKET.png" /></Handheld>
        <Caption from={297} y={420} lines={['foto', '+ selfie.']} />
        <Flash at={SHOT_2} />
      </AbsoluteFill>
    );
  }
  if (f < 334) {
    return (
      <>
        <App name={f < 322 ? 'app_review_off.png' : 'app_review_on.png'} />
        <Touch at={321} x={200} y={1175} />
        <Caption from={312} y={1500} lines={['wer sieht’s?']} />
      </>
    );
  }
  return (
    <>
      <App name="app_success.png" zoom={[334, 1.0, 1.04]} origin="50% 35%" />
      <Caption from={334} y={340} lines={['deine zeit.']} />
      <Caption from={334} y={1430} lines={['foto + selfie.', 'fertig.']} />
    </>
  );
};

// ---------- 12-15 s: out, and the end card ----------

const Mark: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    {[0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => (row === 1 && col === 1 ? null : (
      <rect key={`${row}${col}`} x={col * 17.5} y={row * 17.5} width={13} height={13} rx={4} fill="#92BBAA" opacity={(row + col) % 2 === 1 ? 0.42 : 1} />
    ))))}
  </svg>
);

const Payoff: React.FC = () => {
  const f = useCurrentFrame();
  if (f < 408) {
    return (
      <AbsoluteFill style={{ backgroundColor: '#000' }}>
        <Handheld seed={13} step={STEP} zoom={interpolate(f, [360, 408], [1.04, 1.0])}><Photo name="05_FRIENDS.png" /></Handheld>
        <Caption from={360} y={350} lines={['erst raus,', 'dann scrollen.']} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', gap: 46 }}>
      <Mark size={170} />
      <div style={{ ...outlined, fontSize: 70 }}>obliko - wien &amp; graz</div>
      <div style={{ ...outlined, fontSize: 56 }}>18+ / iPhone</div>
    </AbsoluteFill>
  );
};

export const UgcAd: React.FC = () => {
  useFonts();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {f < 60 ? <Hook /> : f < 150 ? <Choice /> : f < 270 ? <Go /> : f < 360 ? <Proof /> : <Payoff />}
      <Audio src={staticFile('assets/ugc/sound.wav')} />
    </AbsoluteFill>
  );
};
