// All colors of the app live here. Never write a hex code directly in a screen:
// always use `colors.xyz`, so a color change only has to happen in this file.
export const colors = {
  sand: '#F4EEE4', // app background
  paper: '#FBF8F3', // cards, tab bar
  line: '#E3D9CA', // borders, dividers
  ink: '#211E19', // text, primary buttons
  stone: '#6B6358', // secondary text
  olive: '#56632F', // progress, done
  oliveDark: '#2F3818', // onboarding, duel card
  terracotta: '#B5532F', // streak, sponsor, accent
  clayLight: '#EBD9C8', // social chips, hints
} as const;

export type ColorName = keyof typeof colors;
