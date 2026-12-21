// All colors of the app live here, in two palettes (light and dark).
// Never write a hex code directly in a screen: read colors with `useColors()`
// (inside a component) or `makeStyles((colors) => ({ ... }))` (for StyleSheets).
//
// Ink, chalk and forest green.
export type Colors = {
  brand: string;
  bg: string; // app background
  surface: string; // cards, tab bar, inputs
  line: string; // borders, dividers
  text: string; // text, strong outlines
  muted: string; // secondary text, inactive icons
  accent: string; // primary buttons, progress, "done"
  onAccent: string; // text/icons on top of `accent`
  accentDeep: string; // dark feature cards (duel, invite)
  onDeep: string; // text/icons on top of `accentDeep` and `canvas`
  onDeepMuted: string; // softer text on top of `accentDeep` and `canvas`
  canvas: string; // always-dark backdrop (camera, photos), same in both modes
  warm: string; // streak, flame, warnings. Only for icons and large numbers
  tint: string; // soft chips and hints
};

export const lightColors: Colors = {
  brand: '#13513C',
  bg: '#FAF9F6',
  surface: '#FFFFFF',
  line: '#DEDFDA',
  text: '#161615',
  muted: '#60605C',
  accent: '#13513C',
  onAccent: '#FFFFFF',
  accentDeep: '#102D24',
  onDeep: '#FFFFFA',
  onDeepMuted: '#D1D1CB',
  canvas: '#080808',
  warm: '#B93215',
  tint: '#E7EFEA',
};

export const darkColors: Colors = {
  brand: '#13513C',
  bg: '#121212',
  surface: '#1A1A19',
  line: '#353533',
  text: '#FAF9F6',
  muted: '#AEAEA7',
  accent: '#92BBAA',
  onAccent: '#151412',
  accentDeep: '#112D24',
  onDeep: '#FFFFFA',
  onDeepMuted: '#C9C9C4',
  canvas: '#080808',
  warm: '#FF856C',
  tint: '#20342C',
};

export type ColorScheme = 'light' | 'dark';

export const palettes: Record<ColorScheme, Colors> = {
  light: lightColors,
  dark: darkColors,
};
