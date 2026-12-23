import { staticFile } from 'remotion';

// The app's own colours, copied from src/theme/colors.ts (dark) and src/lib/lock/phone.ts.
export const c = {
  bg: '#121212', canvas: '#080808', surface: '#1A1A19', line: '#353533', text: '#FAF9F6', muted: '#AEAEA7',
  brand: '#13513C', accent: '#92BBAA', warm: '#FF856C', deep: '#112D24', onDeep: '#FFFFFA', onDeepMuted: '#C9C9C4',
} as const;

export const FPS = 30;
// Everything is laid out in 1080 x 1920 and drawn at twice the size, so 2160 x 3840 is sharp.
export const W = 1080;
export const H = 1920;
export const SAFE_X = 120;
export const SAFE_Y = 250;

export const DISPLAY = 'ObliDisplay';
export const TEXT = 'ObliText';

const face = (family: string, weight: number, file: string) =>
  `@font-face{font-family:"${family}";font-weight:${weight};src:url("${staticFile('fonts/' + file)}") format("opentype")}`;
// On iPhones the app uses Helvetica Neue. It may not be shipped in a video project, Inter comes closest.
export const fontCss = [
  face(DISPLAY, 500, 'InterDisplay-Medium.otf'), face(DISPLAY, 600, 'InterDisplay-SemiBold.otf'), face(DISPLAY, 700, 'InterDisplay-Bold.otf'),
  face(TEXT, 500, 'Inter-Medium.otf'), face(TEXT, 600, 'Inter-SemiBold.otf'),
].join('\n');

export const asset = (path: string) => staticFile('assets/' + path);
