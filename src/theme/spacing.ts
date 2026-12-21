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

export const radius = {
  button: 14,
  card: 12,
  cardLarge: 14,
  pill: 999,
} as const;

export const layout = {
  screenPadding: 20, // left/right margin of every screen
  minTouchSize: 44, // minimum size of anything tappable
  buttonHeight: 50, // primary button height (52-56)
} as const;
