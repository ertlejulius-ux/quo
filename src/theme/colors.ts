// All colors of the app live here, in two palettes (light and dark).
// Never write a hex code directly in a screen: read colors with `useColors()`
// (inside a component) or `makeStyles((colors) => ({ ... }))` (for StyleSheets).
//
// Palette "Moos": warm paper tones, deep moss green, one warm earth accent.
export type Colors = {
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
  bg: '#F4F1EA',
  surface: '#FBF9F4',
  line: '#DDD8CB',
  text: '#1E2A22',
  muted: '#5C6A60',
  accent: '#3F6B4F',
  onAccent: '#FFFFFF',
  accentDeep: '#1F3A2B',
  onDeep: '#F1EFE7',
  onDeepMuted: '#C9D2C8',
  canvas: '#121A15',
  warm: '#A5532F',
  tint: '#E7E3D5',
};

export const darkColors: Colors = {
  bg: '#121A15',
  surface: '#1A241D',
  line: '#2B3A2F',
  text: '#E8EDE4',
  muted: '#9AAA9F',
  accent: '#86B898',
  onAccent: '#0D1510',
  accentDeep: '#223F2F',
  onDeep: '#EEF1EA',
  onDeepMuted: '#AEBDB2',
  canvas: '#070B09',
  warm: '#E0845C',
  tint: '#25302A',
};

export type ColorScheme = 'light' | 'dark';

export const palettes: Record<ColorScheme, Colors> = {
  light: lightColors,
  dark: darkColors,
};
