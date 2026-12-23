import { Platform } from 'react-native';

// Spacing always in steps of 4. Use `spacing.md` instead of `16`.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

// One set of corners for the whole app. Inner corners are the outer corner minus the gap.
export const radius = {
  chip: 8, // small labels on posters
  thumb: 10, // small photo tiles
  control: 16, // buttons, inputs, day cells, choice chips
  button: 16,
  card: 20, // cards, photos, stat blocks
  cardLarge: 20,
  poster: 28, // quest, roll and event posters, the map
  pill: 999, // round buttons and capsules
} as const;

export const layout = {
  screenPadding: 20, // left/right margin of every screen
  minTouchSize: Platform.OS === 'android' ? 48 : 44, // minimum size of anything tappable
  buttonHeight: 50, // primary button height (52-56)
} as const;
