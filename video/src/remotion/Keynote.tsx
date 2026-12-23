import type { ReactNode } from 'react';
import { Archive, Bell, CloudOff, Languages, Lock, MoonStar, Plane, Share2, Users } from 'lucide-react';
import { Audio, Freeze, Img, Sequence, useCurrentFrame } from 'remotion';

import { day, Fade, focus, Keyboard, KH, KPhone, KStage, KW, type Look, Mark, night, Pic, Reel, s, Say, Scroll, Sheet, SheetPic, Tap } from './keynote-ui';
import { asset, DISPLAY } from './theme';
import { inOut, LockPage, PT_H, PT_W, tween } from './ui';

// The keynote: every feature of the app, one thought at a time. Inside it is dark, outside it is light.
// All pages in the phone are the real app. iOS draws the lock page and the map, so those two are redrawn.

const R = 1395; // the phone stands on the right
const M = KH / 2;
const DARK_APP = '#121212';
const LIGHT_APP = '#FAF9F6';

const Card = ({ src, w, style }: { src: string; w: number; style?: React.CSSProperties }) => (
  <Img src={asset('keynote/' + src + '_card.webp')} style={{ position: 'absolute', width: w, height: (w * 2034) / 1144, borderRadius: w * 0.075, boxShadow: '0 30px 60px rgba(20,24,22,.22)', ...style }} />
);

// ---------- Opening ----------

function Opening() {
  return (
    <>
      <Say look={night} at={8} to={s(2.5)} title={['Neu in der Stadt.']} x={0} width={KW} align="center" size={132} />
      <Say look={night} at={s(2.6)} to={s(5.4)} title={['Und abends doch wieder', 'nur am Handy.']} x={0} width={KW} align="center" size={132} />
    </>
  );
}

function Hello() {
  const f = useCurrentFrame();
  const up = tween(f, s(1.5), 34, 0, 1, inOut);
  return (
    <>
      <div style={{ position: 'absolute', left: KW / 2 - 90, top: 0, willChange: 'transform', transform: `translateY(${390 - 200 * up}px) scale(${1 - 0.22 * up})` }}><Mark size={180} at={6} color={night.green} /></div>
      <Say look={night} at={s(2.1)} title={['Obliko']} x={0} y={545} width={KW} align="center" size={170} />
      <Say look={night} at={s(2.8)} title={['Erst raus, dann scrollen.']} x={0} y={730} width={KW} align="center" size={62} />
    </>
  );
}

// ---------- Lock ----------

function Closed() {
  return (
    <>
      <Say look={night} at={10} eyebrow="Die Sperre" title={['Deine Apps', 'sind zu.']} text={['Du suchst aus, welche. Auf gehen sie erst,', 'wenn du draußen warst.']} />
      <KPhone dark poses={[{ at: 0, x: R, y: M, k: 1 }]}><LockPage /><Tap at={s(4.4)} x={201} y={804} /></KPhone>
    </>
  );
}

function Steps() {
  const f = useCurrentFrame();
  const col = [
    { x: 400, n: 'Quest aussuchen', pic: 'today_light', light: true },
    { x: 960, n: 'Rausgehen, Foto machen', pic: 'cam_light', light: false },
    { x: 1520, n: 'Deine Zeit bekommen', pic: 'success_light', light: true },
  ];
  return col.map((c, i) => {
    const at = 8 + i * 24, p = tween(f, at, 22);
    return (
      <div key={c.n}>
        <div style={{ position: 'absolute', left: c.x - 270, width: 540, top: 92, textAlign: 'center', opacity: p, willChange: 'transform', transform: `translateY(${(1 - p) * 24}px)` }}>
          <div style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 40, color: day.green }}>{i + 1}</div>
          <div style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 44, letterSpacing: -1, color: day.text, marginTop: 8 }}>{c.n}</div>
        </div>
        <KPhone light={c.light} rise={at + 5} poses={[{ at: 0, x: c.x, y: 770, k: 1 }]}><Pic src={c.pic} /></KPhone>
      </div>
    );
  });
}

// ---------- Today ----------

function Today() {
  const a = s(5), b = s(9.4);
  return (
    <>
      <Say look={day} at={8} to={a} eyebrow="Heute" title={['Jeden Tag', 'drei Quests.']} text={['Eine für alle in deiner Stadt, eine nach dem,', 'was du magst, und eine, die etwas Mut braucht.']} />
      <Say look={day} at={a + 3} to={b} eyebrow="Heute" title={['Nichts dabei?', 'Dann würfle.']} text={['Dreimal am Tag bekommst du', 'eine andere Quest.']} />
      <Say look={day} at={b + 3} eyebrow="Heute" title={['Jede ist eine', 'kleine Aufgabe.']} text={['Manche führt dich an einen bestimmten Ort,', 'andere gehen überall. Wie lange sie dauert,', 'steht dabei.']} />
      <KPhone light poses={[{ at: 0, x: R, y: M, k: 1 }, { at: s(1.9), x: R, y: focus(560, 1.36), k: 1.36 }, { at: a - 10, x: R, y: focus(500, 1.12), k: 1.12 }, { at: b - 6, x: R, y: focus(330, 1.5), k: 1.5 }]}>
        <Reel dir="dice" count={190} at={a + 24} />
        <Tap at={a + 22} x={201} y={744} />
      </KPhone>
    </>
  );
}

function Many() {
  const f = useCurrentFrame();
  const n = Math.round(280 * tween(f, 6, 40));
  const p = tween(f, 4, 20);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, width: KW, top: 210, textAlign: 'center', opacity: p, fontFamily: DISPLAY, fontWeight: 600, fontSize: 380, lineHeight: 1, letterSpacing: -16, color: day.green, fontVariantNumeric: 'tabular-nums' }}>{n}</div>
      <Say look={day} at={16} title={['Rund 280 Quests in Wien. Und genauso viele in Graz.']} text={['Was du gemacht hast, kommt zwei Monate lang nicht wieder.']} x={0} y={755} width={KW} align="center" size={62} />
    </>
  );
}

function Variants() {
  return (
    <>
      <Say look={day} at={8} title={['Regnet es oder ist', 'es schon dunkel?']} text={['Dann kannst du auch daheim eine machen.']} x={230} y={205} width={660} size={54} small={29} align="center" />
      <KPhone light rise={14} poses={[{ at: 0, x: 560, y: 846, k: 1.05 }]}><Pic src="todayhome_light" /></KPhone>
      <Say look={day} at={s(1.6)} title={['Ist ein Freund', 'in der Nähe?']} text={['Dann kommt manchmal eine für euch beide.']} x={1030} y={205} width={660} size={54} small={29} align="center" />
      <KPhone light rise={s(1.6) + 6} poses={[{ at: 0, x: 1360, y: 846, k: 1.05 }]}><Pic src="todayfriends_light" /></KPhone>
    </>
  );
}

// ---------- 300 metres ----------

const WAY = [[590, 702], [652, 648], [716, 590], [780, 531], [864, 517]];
function along(t: number) {
  const seg = WAY.slice(1).map((p, i) => Math.hypot(p[0] - WAY[i][0], p[1] - WAY[i][1]));
  let d = t * seg.reduce((a, b) => a + b, 0), i = 0;
  while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
  const q = Math.min(1, d / seg[i]);
  return { x: WAY[i][0] + (WAY[i + 1][0] - WAY[i][0]) * q, y: WAY[i][1] + (WAY[i + 1][1] - WAY[i][1]) * q };
}
const METRE = 0.8666; // of the drawn map, before it is scaled

function Away() {
  const f = useCurrentFrame();
  const open = tween(f, 6, 34, 0, 1, inOut);
  const t = tween(f, s(1.4), s(3), 0, 1, inOut);
  const you = along(t);
  const far = Math.hypot(you.x - WAY[0][0], you.y - WAY[0][1]) / METRE;
  const ok = far >= 300;
  const k = 1.15;
  return (
    <>
      <div style={{ position: 'absolute', left: 930, top: 0, width: 990, height: KH, overflow: 'hidden', opacity: open }}>
        <div style={{ position: 'absolute', left: 495 - 640 * k + 20, top: -150, width: 1080, height: 1080, willChange: 'transform', transform: `scale(${k * (1.06 - 0.06 * open)})`, transformOrigin: '0 0' }}>
          <Img src={asset('keynote/walk.webp')} style={{ position: 'absolute', width: 1080, height: 1080 }} />
          <svg width={1080} height={1080} style={{ position: 'absolute', overflow: 'visible' }}>
            <circle cx={WAY[0][0]} cy={WAY[0][1]} r={300 * METRE * open} fill={day.green} fillOpacity={0.13} stroke={day.green} strokeWidth={3.5} />
            <circle cx={WAY[0][0]} cy={WAY[0][1]} r={25} fill={day.green} />
            <path d={`M${WAY[0][0] - 10} ${WAY[0][1] + 1}l10-9 10 9M${WAY[0][0] - 7} ${WAY[0][1] - 1}v10h14v-10`} fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={you.x} cy={you.y} r={27} fill="#0A84FF" fillOpacity={0.2} />
            <circle cx={you.x} cy={you.y} r={13} fill="#0A84FF" stroke="#fff" strokeWidth={4.5} />
          </svg>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 64, display: 'flex', justifyContent: 'center' }}>
          <div style={{ minWidth: 320, textAlign: 'center', padding: '20px 40px', borderRadius: 40, background: ok ? day.green : '#fff', color: ok ? '#fff' : day.text, boxShadow: '0 12px 34px rgba(20,24,22,.18)', fontWeight: 600, fontSize: 32, letterSpacing: -0.5, fontVariantNumeric: 'tabular-nums' }}>{ok ? 'Jetzt zählt die Quest' : `${Math.round(far)} m von zu Hause`}</div>
        </div>
        <div style={{ position: 'absolute', right: 18, bottom: 14, fontSize: 15, fontWeight: 500, color: '#6C6B66' }}>© OpenStreetMap, Overture Maps</div>
      </div>
      <Say look={day} at={8} eyebrow="Rausgehen" title={['Mindestens', '300 Meter weg', 'von zu Hause.']} text={['Das prüft dein Handy selbst. Wo du wohnst,', 'wird nirgends hochgeladen.']} x={130} width={760} />
    </>
  );
}

// ---------- Camera ----------

function Camera() {
  const f = useCurrentFrame();
  const a = s(2.9), b = s(5.6);
  const flash = (at: number) => (f < at ? 0 : 1 - tween(f, at, 10));
  return (
    <>
      <Say look={night} at={8} to={a + 4} eyebrow="Das Foto" title={['Erst der Ort.']} text={['Mit Zoom, Blitz und allem,', 'was du von der Kamera kennst.']} />
      <Say look={night} at={a + 7} to={b + 4} eyebrow="Das Foto" title={['Dann du.']} text={['Mit Selbstauslöser, wenn du', 'beide Hände brauchst.']} />
      <Say look={night} at={b + 7} eyebrow="Das Foto" title={['Beides in einem.']} text={['Du machst es direkt in der App.', 'Bilder aus der Galerie gehen nicht.']} />
      <KPhone dark light={f >= b + 4} poses={[{ at: 0, x: R, y: M, k: 1 }]}>
        <Fade at={-20} to={a + 6}><Pic src="cam_light" /></Fade>
        <Fade at={a + 4} to={b + 6}><Pic src="selfie_light" /></Fade>
        <Fade at={b + 4}><Pic src="review_light" /></Fade>
        <Tap at={a} x={201} y={793} /><Tap at={b} x={201} y={793} />
        <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: 0.9 * Math.max(flash(a + 1), flash(b + 1)), zIndex: 7 }} />
      </KPhone>
    </>
  );
}

function Audience() {
  return (
    <>
      <Say look={day} at={8} eyebrow="Zeigen" title={['Du sagst,', 'wer es sieht.']} text={['Freunde, einzelne Gruppen oder', 'nur du selbst.']} />
      <KPhone light poses={[{ at: -40, x: R, y: M, k: 1, dur: 1 }, { at: 6, x: R, y: focus(600, 1.62), k: 1.62, dur: 44 }]}><Pic src="review_light" /></KPhone>
    </>
  );
}

// ---------- Time ----------

function Time() {
  const a = s(3.7);
  return (
    <>
      <Say look={day} at={8} to={a} eyebrow="Deine Zeit" title={['Geschafft. Deine', 'Apps sind offen.']} text={['Bis zu zweimal am Tag bringt dir', 'eine Quest Zeit.']} />
      <Say look={day} at={a + 3} eyebrow="Deine Zeit" title={['Von 0 Minuten', 'bis 2 Stunden.']} text={['Du stellst selbst ein, wie viel', 'eine Quest bringt.']} />
      <KPhone light poses={[{ at: 0, x: R, y: M, k: 1 }, { at: a + 2, x: R, y: focus(265, 1.5), k: 1.5, dur: 36 }]}>
        <Fade at={-20} to={a + 4}><Pic src="success_light" /></Fade>
        <Fade at={a}><Reel dir="wheel" count={270} at={a + 20} /></Fade>
      </KPhone>
    </>
  );
}

// The clock only runs while a locked app is open.
function Clock() {
  const f = useCurrentFrame();
  const on = (g: number) => (g >= s(1) && g < s(2.7)) || g >= s(4.3);
  const run = Math.max(0, Math.min(f, s(2.7)) - s(1)) + Math.max(0, f - s(4.3));
  const left = 30 * 60 - Math.round(run * 7);
  const active = on(f);
  const p = tween(f, 4, 20);
  return (
    <>
      <Say look={day} at={6} title={['Die Zeit läuft nur, wenn du scrollst.']} text={['Steckst du das Handy weg, bleibt sie stehen.']} x={0} y={245} width={KW} align="center" size={74} />
      <div style={{ position: 'absolute', left: 0, width: KW, top: 420, textAlign: 'center', fontFamily: DISPLAY, fontWeight: 600, fontSize: 330, lineHeight: 1, letterSpacing: -12, fontVariantNumeric: 'tabular-nums', color: active ? day.text : '#C6C5BF', opacity: p }}>
        {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 830, display: 'flex', justifyContent: 'center', opacity: p }}>
        <div style={{ width: 430, padding: '20px 0', textAlign: 'center', borderRadius: 40, background: active ? day.green : day.tile, color: active ? '#fff' : day.muted, fontWeight: 600, fontSize: 32, letterSpacing: -0.5 }}>{active ? 'Gesperrte App offen' : 'Handy weggesteckt'}</div>
      </div>
    </>
  );
}

function Soon() {
  const f = useCurrentFrame();
  const p = tween(f, 16, 24);
  return (
    <>
      <div style={{ position: 'absolute', left: KW / 2 - 480, top: 300, width: 960, height: 190, borderRadius: 54, background: '#F1F0EC', opacity: p, willChange: 'transform', transform: `translateY(${-(1 - p) * 90}px) scale(${0.94 + 0.06 * p})`, boxShadow: '0 30px 70px rgba(20,24,22,.14)' }}>
        <div style={{ position: 'absolute', left: 38, top: 39, width: 112, height: 112, borderRadius: 27, background: day.green, display: 'grid', placeItems: 'center' }}><Mark size={60} at={-60} color="#FFFFFF" /></div>
        <div style={{ position: 'absolute', left: 184, top: 46, fontWeight: 600, fontSize: 37, letterSpacing: -0.7, color: day.text }}>Noch 5 Minuten</div>
        <div style={{ position: 'absolute', left: 184, top: 97, fontWeight: 500, fontSize: 34, letterSpacing: -0.6, color: '#3B3B38' }}>Dann gehen deine Apps wieder zu.</div>
        <div style={{ position: 'absolute', right: 40, top: 50, fontWeight: 500, fontSize: 27, color: day.muted }}>jetzt</div>
      </div>
      <Say look={day} at={26} title={['Bevor Schluss ist, sagt Obliko dir Bescheid.']} text={['Dann kannst du das Video noch fertig schauen.']} x={0} y={700} width={KW} align="center" size={70} />
    </>
  );
}

// ---------- Lock in depth ----------

const SENTENCE = 'Ich bin mir voll bewusst, dass ich jetzt Social Media nutze.';
function Typing() {
  const f = useCurrentFrame();
  const at = s(1.7);
  const n = Math.min(SENTENCE.length, Math.max(0, Math.floor((f - at) / 2)));
  const page = <Pic src="rules1_dark" />;
  return (
    <>
      <Say look={night} at={8} eyebrow="Die Sperre" title={['Du willst trotzdem', 'scrollen?']} text={['Dann schreibst du erst diesen Satz ab.', 'Kopieren geht nicht.']} />
      <KPhone dark poses={[{ at: 0, x: R, y: M, k: 1 }, { at: s(0.9), x: R, y: M, k: 1.1, dur: 40 }]}>
        <Sheet at={s(0.7)} page={page} bg={DARK_APP}>
          {n === 0 ? <SheetPic src="type0_dark" h={473} /> : <SheetPic src={`type/${String(n - 1).padStart(3, '0')}`} h={473} />}
          <Keyboard char={n > 0 && n < SENTENCE.length ? SENTENCE[n - 1] : undefined} />
        </Sheet>
      </KPhone>
    </>
  );
}

function Shut() {
  const f = useCurrentFrame();
  const a = s(4.6);
  return (
    <>
      <Say look={night} at={8} to={a} eyebrow="Die Sperre" title={['Oder du machst', 'ganz zu.']} text={['Bis morgen, drei Tage, eine Woche oder bis zu', 'einem Tag, zum Beispiel bis zur Prüfung.', 'Dann öffnet auch eine Quest nichts.']} />
      <Say look={night} at={a + 3} eyebrow="Die Sperre" title={['Und nachts', 'bleiben sie zu.']} text={['Feste Sperrzeiten gelten an den Tagen,', 'die du aussuchst. Auch wenn du noch', 'Minuten übrig hast.']} />
      <KPhone dark poses={[{ at: 0, x: R, y: M, k: 1 }, { at: 12, x: R, y: focus(340, 1.36), k: 1.36, dur: 40 }, { at: a, x: R, y: focus(590, 1.4), k: 1.4 }]}>
        <Sheet at={-60} to={a - 6} page={<Pic src="rules1_dark" />} bg={DARK_APP}>
          <SheetPic src={f < s(1.9) ? 'closed_dark' : 'closedweek_dark'} /><Tap at={s(1.9) - 1} x={201} y={313} />
        </Sheet>
      </KPhone>
    </>
  );
}

function Apple() {
  return <Say look={night} at={8} title={['Gemacht mit', 'Apples Bildschirmzeit.']} text={['Welche Apps du sperrst, weiß nur dein iPhone.', 'Obliko sieht es nicht.']} x={0} width={KW} align="center" size={118} small={40} />;
}

// ---------- Week and rules ----------

function Week() {
  const a = s(4);
  return (
    <>
      <Say look={day} at={8} to={a} eyebrow="Deine Woche" title={['Fünf Quests.', 'Zwei freie Tage.']} text={['Oder zwei Quests und fünf freie Tage.', 'Das Ziel setzt du dir selbst.']} />
      <Say look={day} at={a + 3} eyebrow="Deine Woche" title={['Frei heißt frei.']} text={['An freien Tagen gibt es deine Zeit ohne Quest.', 'Bleibst du daheim, gibt es Quests für daheim.', 'Und am Montag fängt alles neu an.']} />
      <KPhone light poses={[{ at: 0, x: R, y: M, k: 1 }, { at: s(1.2), x: R, y: focus(320, 1.42), k: 1.42 }, { at: a, x: R, y: focus(560, 1.42), k: 1.42 }]}>
        <Sheet at={12} page={<Pic src="today_light" />} bg={LIGHT_APP}><SheetPic src="week_light" /></Sheet>
      </KPhone>
    </>
  );
}

function Rules() {
  return (
    <>
      <Say look={day} at={8} eyebrow="Deine Regeln" title={['Alles, was du', 'einstellen kannst,', 'auf einer Seite.']} text={['Auch, was du magst und ob du gern', 'fremde Leute ansprichst. Danach', 'suchen wir deine Quests aus.']} />
      <KPhone light poses={[{ at: 0, x: R, y: M, k: 1.1 }]}><Scroll name="rules" h={2304} top={122} moves={[[s(1), 42, 430], [s(2.6), 42, 900], [s(4.2), 42, 1430]]} /></KPhone>
    </>
  );
}

// ---------- People ----------

function Feed() {
  const a = s(4.6);
  return (
    <>
      <Say look={day} at={8} to={a} eyebrow="Feed" title={['Schau, wo die', 'anderen waren.']} text={['Fotos von Freunden und Gruppen,', '24 Stunden lang. Mit Herz und Kommentaren.']} />
      <Say look={day} at={a + 3} eyebrow="Feed" title={['Und dann ist', 'Schluss.']} text={['Der Feed hat ein Ende.', 'Danach bist du dran.']} />
      <KPhone light poses={[{ at: 0, x: R, y: M, k: 1 }]}><Scroll name="feed" h={2296} top={62} bar moves={[[s(1.2), 42, 589], [s(2.8), 42, 1178], [s(4.3), 36, 1422]]} /></KPhone>
    </>
  );
}

function Groups() {
  return (
    <>
      <Say look={day} at={8} eyebrow="Gruppen" title={['Deine WG.', 'Deine Uni.', 'Neu in Wien.']} text={['In private Gruppen kommt man nur mit Code,', 'in die der Stadt kann jeder. Dort erscheint', 'dein Foto erst nach drei Stunden.']} width={780} x={130} />
      <KPhone light rise={4} poses={[{ at: 0, x: 1190, y: 600, k: 0.92 }]}><Pic src="groups_light" /></KPhone>
      <KPhone light rise={14} poses={[{ at: 0, x: 1625, y: 500, k: 0.92 }]}><Pic src="feedgroup_light" /></KPhone>
    </>
  );
}

function MapScene() {
  const f = useCurrentFrame();
  const a = s(4.6);
  const pins = Math.min(5, Math.max(0, Math.floor((f - s(0.8)) / 15) + 1));
  return (
    <>
      <Say look={day} at={8} to={a} eyebrow="Karte" title={['Deine Stadt', 'wird voller.']} text={['Jedes Foto klebt dort, wo du es', 'gemacht hast.']} />
      <Say look={day} at={a + 3} eyebrow="Karte" title={['Und die von', 'deinen Freunden.']} text={['Orte sieht man nur, wenn jemand sie teilt.', 'Einen Tag später und nur ungefähr.']} />
      <KPhone light poses={[{ at: 0, x: R, y: M, k: 1 }, { at: 10, x: R, y: focus(440, 1.2), k: 1.2, dur: 90 }]}>
        {[0, 1, 2, 3, 4, 5].map((n) => (n <= pins ? <Fade key={n} at={n === 0 ? -20 : s(0.8) + (n - 1) * 15}><Pic src={`pin${n}_light`} /></Fade> : null))}
        <Fade at={a + 2}><Pic src="mapfriends_light" /></Fade>
        <Tap at={a} x={201} y={160} />
      </KPhone>
      <div style={{ position: 'absolute', left: 170, bottom: 44, fontSize: 17, fontWeight: 500, color: '#A3A29C' }}>Karte nachgezeichnet, © OpenStreetMap, Overture Maps</div>
    </>
  );
}

// ---------- Events ----------

function Events() {
  const f = useCurrentFrame();
  const a = s(4.4), b = s(8.6), tap = a + 26, go = tap + 36, show = go + 36;
  const pic = f < go ? 'event_light' : f < show ? 'eventgo_light' : 'eventshare_light';
  return (
    <>
      <Say look={day} at={8} to={a} eyebrow="Events" title={['Was diese Woche', 'los ist.']} text={['Konzerte, Flohmärkte, Uni und Sport in Wien', 'und Graz. Ganz oben steht, was zu dir passt.']} />
      <Say look={day} at={a + 3} to={b} eyebrow="Events" title={['Ich geh hin.']} text={['Zwei Stunden vorher bekommst du Bescheid.', 'Wenn du willst, sehen deine Freunde,', 'dass du hingehst.']} />
      <Say look={day} at={b + 3} eyebrow="Events" title={['Ein Event zählt', 'als Quest.']} text={['Foto vor Ort machen, Event genießen.', 'Deine Zeit kommt, wenn es vorbei ist.']} />
      <KPhone light poses={[{ at: 0, x: R, y: M, k: 1 }, { at: a + 4, x: R, y: focus(400, 1.22), k: 1.22 }, { at: b, x: R, y: M, k: 1 }]}>
        <Sheet at={tap} to={b - 4} page={f < tap + 30 ? <Scroll name="events" h={1115} top={62} bar moves={[[s(1.2), 40, 241], [s(3), 40, 0]]} /> : <Pic src="eventsgoing_light" />} bg={LIGHT_APP}>
          <SheetPic src={pic} />
          <Tap at={go - 1} x={201} y={476} /><Tap at={show - 1} x={359} y={549} />
        </Sheet>
        <Tap at={tap} x={201} y={290} />
      </KPhone>
    </>
  );
}

// ---------- Sharing ----------

function Share() {
  const f = useCurrentFrame();
  const a = s(4.2);
  const cards = [['share_photo', 1010, -3], ['share_poster', 1345, 0], ['share_print', 1680, 3]] as const;
  const week = [['sharew_print', 1165, -2.5], ['sharew_poster', 1605, 2.5]] as const;
  const leave = tween(f, a - 6, 18, 0, 1, inOut);
  return (
    <>
      <Say look={day} at={8} to={a} eyebrow="Teilen" title={['Zeig deinen', 'Tag.']} text={['In drei Looks und in deiner Farbe,', 'fertig für die Story.']} width={760} x={130} />
      <Say look={day} at={a + 3} eyebrow="Teilen" title={['Oder die ganze', 'Woche.']} text={['Der genaue Ort und die Namen von', 'anderen stehen nie auf dem Bild.']} width={760} x={130} />
      {cards.map(([src, x, r], i) => {
        const p = tween(f, 10 + i * 8, 28);
        return <Card key={src} src={src} w={305} style={{ left: x - 152, top: M - 271 + Math.abs(r) * 6, willChange: 'transform', transform: `translateY(${(1 - p) * 140 - leave * 60}px) rotate(${r * p}deg)`, opacity: Math.min(1, p * 1.6) * (1 - leave), zIndex: i === 1 ? 2 : 1 }} />;
      })}
      {week.map(([src, x, r], i) => {
        const p = tween(f, a + 4 + i * 9, 28);
        return <Card key={src} src={src} w={400} style={{ left: x - 200, top: M - 356, willChange: 'transform', transform: `translateY(${(1 - p) * 140}px) rotate(${r * p}deg)`, opacity: Math.min(1, p * 1.6) }} />;
      })}
    </>
  );
}

// ---------- Privacy, and what is missing on purpose ----------

function Privacy() {
  const f = useCurrentFrame();
  const rows = [
    ['Dein Zuhause', 'steht nur auf deinem Handy'],
    ['Deine gesperrten Apps', 'kennt nur dein iPhone'],
    ['Deine Orte', 'sieht niemand, außer du teilst sie'],
    ['Deine Fotos', 'kannst du archivieren oder für immer löschen'],
    ['Deine Daten', 'liegen in Frankfurt'],
  ];
  return (
    <>
      <Say look={night} at={8} title={['Was privat ist, bleibt privat.']} x={200} y={185} width={1500} size={92} />
      {rows.map(([a, b], i) => {
        const p = tween(f, 26 + i * 11, 22);
        return (
          <div key={a} style={{ position: 'absolute', left: 200, right: 200, top: 340 + i * 118, height: 118, borderTop: `1.5px solid ${night.line}`, display: 'flex', alignItems: 'center', opacity: p, willChange: 'transform', transform: `translateY(${(1 - p) * 22}px)`, fontSize: 40, letterSpacing: -0.8 }}>
            <div style={{ width: 620, fontWeight: 600, color: night.text }}>{a}</div><div style={{ fontWeight: 500, color: night.muted }}>{b}</div>
          </div>
        );
      })}
    </>
  );
}

function Nothing() {
  const f = useCurrentFrame();
  const rows = ['Keine Punkte.', 'Keine Ranglisten.', 'Keine Streaks.', 'Kein Shop.'];
  const end = s(3.5);
  const gone = tween(f, end - 9, 9, 0, 1, inOut);
  return (
    <>
      {rows.map((r, i) => {
        const p = tween(f, 8 + i * 15, 20);
        return <div key={r} style={{ position: 'absolute', left: 0, width: KW, top: 226 + i * 157, textAlign: 'center', fontFamily: DISPLAY, fontWeight: 600, fontSize: 132, lineHeight: 1.1, letterSpacing: -3.4, color: day.text, opacity: p * (1 - gone), willChange: 'transform', transform: `translateY(${(1 - p) * 30 - gone * 16}px)` }}>{r}</div>;
      })}
      <Say look={{ ...day, text: day.green }} at={end + 3} title={['Du sammelst nur Orte.']} x={0} width={KW} align="center" size={132} />
    </>
  );
}

// ---------- Everything at a glance ----------

type Tile = { c: [number, number]; r: [number, number]; dark?: boolean; green?: boolean; node: ReactNode };
function Overview() {
  const f = useCurrentFrame();
  const W = 292, G = 18, L = (KW - 6 * W - 5 * G) / 2, Y = 236, T = (KH - L - Y - 3 * G) / 4;
  const Big = ({ a, b, look = day }: { a: string; b: string; look?: Look }) => (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
      <div style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 66, letterSpacing: -2, lineHeight: 1, color: look.text, whiteSpace: 'nowrap' }}>{a}</div>
      <div style={{ fontWeight: 500, fontSize: 22, letterSpacing: -0.3, color: look.muted, marginTop: 12, whiteSpace: 'nowrap' }}>{b}</div>
    </div>
  );
  const Icon = ({ i: I, t }: { i: typeof Bell; t: string }) => (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <I size={46} strokeWidth={1.8} color={day.green} /><div style={{ fontWeight: 600, fontSize: 24, letterSpacing: -0.4, color: day.text, whiteSpace: 'nowrap' }}>{t}</div>
    </div>
  );
  const Shot = ({ src, y, k, label }: { src: string; y: number; k: number; label: string }) => (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 26, textAlign: 'center', fontWeight: 600, fontSize: 25, letterSpacing: -0.4, color: day.text }}>{label}</div>
      <div style={{ position: 'absolute', left: (W - 236) / 2, top: 80, width: 236, bottom: 0, borderRadius: '22px 22px 0 0', overflow: 'hidden', boxShadow: '0 8px 24px rgba(20,24,22,.14)' }}>
        <Img src={asset('keynote/' + src + '.webp')} style={{ position: 'absolute', left: (236 - PT_W * k) / 2, top: -y * k, width: PT_W * k, height: PT_H * k }} />
      </div>
    </>
  );
  const tiles: Tile[] = [
    { c: [0, 1], r: [0, 2], node: <Shot src="today_light" y={128} k={0.62} label="Drei Quests am Tag" /> },
    { c: [1, 2], r: [0, 1], green: true, node: <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22 }}><Lock size={50} strokeWidth={2} color="#fff" /><div style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 40, letterSpacing: -1, color: '#fff' }}>Apps zu, bis du raus warst</div></div> },
    { c: [3, 1], r: [0, 1], node: <Big a="300 m" b="weg von zu Hause" /> },
    { c: [4, 1], r: [0, 2], node: <Shot src="mapmine_light" y={128} k={0.62} label="Karte mit deinen Fotos" /> },
    { c: [5, 1], r: [0, 1], node: <Icon i={Plane} t="Reisemodus" /> },
    { c: [1, 1], r: [1, 1], node: <Big a="3 ×" b="würfeln am Tag" /> },
    { c: [2, 1], r: [1, 2], node: <Shot src="review_light" y={132} k={0.62} label="Foto und Selfie" /> },
    { c: [3, 1], r: [1, 1], node: <Big a="0–2 Std." b="Zeit pro Quest" /> },
    { c: [5, 1], r: [1, 1], node: <Icon i={MoonStar} t="Hell und dunkel" /> },
    { c: [0, 1], r: [2, 1], node: <Big a="24 Std." b="Feed mit Ende" /> },
    { c: [1, 1], r: [2, 1], node: <Icon i={Users} t="Private Gruppen" /> },
    { c: [3, 1], r: [2, 2], node: <Shot src="events_light" y={112} k={0.62} label="Events der Woche" /> },
    { c: [4, 1], r: [2, 1], node: <Icon i={Bell} t="Erinnerungen" /> },
    { c: [5, 1], r: [2, 1], node: <Icon i={Archive} t="Foto-Archiv" /> },
    { c: [0, 1], r: [3, 1], node: <Icon i={CloudOff} t="Geht auch ohne Netz" /> },
    { c: [1, 2], r: [3, 1], node: <Big a="2 bis 7" b="Quests pro Woche, der Rest ist frei" /> },
    { c: [4, 1], r: [3, 1], node: <Icon i={Languages} t="Deutsch, Englisch" /> },
    { c: [5, 1], r: [3, 1], node: <Icon i={Share2} t="Für die Story" /> },
  ];
  return (
    <>
      <Say look={day} at={4} title={['Alles auf einen Blick.']} x={0} y={128} width={KW} align="center" size={76} />
      {tiles.map((t, i) => {
        const p = tween(f, 10 + (t.c[0] + t.r[0]) * 5, 24);
        const cut = i === 6 ? { width: W } : null;
        return (
          <div key={i} style={{ position: 'absolute', left: L + t.c[0] * (W + G), top: Y + t.r[0] * (T + G), width: t.c[1] * W + (t.c[1] - 1) * G, height: t.r[1] * T + (t.r[1] - 1) * G, borderRadius: 30, overflow: 'hidden', background: t.green ? day.green : day.tile, opacity: p, willChange: 'transform', transform: `translateY(${(1 - p) * 34}px)`, ...cut }}>{t.node}</div>
        );
      })}
    </>
  );
}

function End() {
  return (
    <>
      <div style={{ position: 'absolute', left: KW / 2 - 62, top: 235 }}><Mark size={124} at={6} color={night.green} /></div>
      <Say look={night} at={18} title={['Erst raus,', 'dann scrollen.']} x={0} y={570} width={KW} align="center" size={150} />
      <Say look={{ ...night, text: night.muted }} at={36} title={['Obliko für iPhone. In Wien und Graz, ab 18.']} x={0} y={845} width={KW} align="center" size={38} />
    </>
  );
}

// ---------- The order ----------

export const SCENES: [string, number, Look, () => ReactNode][] = [
  ['Anfang', 5.5, night, Opening], ['Obliko', 5, night, Hello], ['Sperre', 5.2, night, Closed], ['So geht es', 6, day, Steps],
  ['Heute', 13.6, day, Today], ['Quests', 4.6, day, Many], ['Daheim und Freunde', 6.4, day, Variants], ['300 Meter', 6.4, day, Away],
  ['Kamera', 9, night, Camera], ['Wer es sieht', 4.6, day, Audience], ['Zeit', 9.4, day, Time], ['Uhr', 6.4, day, Clock], ['Hinweis', 4.6, day, Soon],
  ['Satz', 7.4, night, Typing], ['Komplett zu', 9.6, night, Shut], ['Apple', 4.6, night, Apple], ['Woche', 8.8, day, Week], ['Regeln', 6.4, day, Rules],
  ['Feed', 8.4, day, Feed], ['Gruppen', 6.4, day, Groups], ['Karte', 9.2, day, MapScene], ['Events', 13, day, Events], ['Teilen', 8.6, day, Share],
  ['Privat', 7.4, night, Privacy], ['Ohne', 6, day, Nothing], ['Überblick', 7.6, day, Overview], ['Ende', 6, night, End],
];
export const STARTS = SCENES.map((_, i) => SCENES.slice(0, i).reduce((a, x) => a + s(x[1]), 0));
export const KEYNOTE_FRAMES = SCENES.reduce((a, x) => a + s(x[1]), 0);
const MIX = 14;

function Scene({ look, first, children }: { look: Look; first: boolean; children: ReactNode }) {
  const f = useCurrentFrame();
  return <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: look.bg, opacity: first ? 1 : tween(f, 0, MIX, 0, 1, inOut) }}>{children}</div>;
}

export function Keynote() {
  const f = useCurrentFrame() / 2;
  return (
    <KStage>
      <Audio src={asset('sfx/keynote.wav')} volume={0.55} />
      <Freeze frame={f}>
      {SCENES.map(([name, d, look, Part], i) => (
        <Sequence key={name} name={name} from={STARTS[i]} durationInFrames={s(d) + (i === SCENES.length - 1 ? 0 : MIX)} layout="none"><Scene look={look} first={i === 0}><Part /></Scene></Sequence>
      ))}
      </Freeze>
      <div style={{ position: 'absolute', inset: 0, background: '#000', opacity: tween(f, KEYNOTE_FRAMES - 20, 19) }} />
    </KStage>
  );
}
