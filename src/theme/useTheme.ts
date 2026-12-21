import { inks, usePersonal } from '@/store/style';
import { useMemo } from 'react';
import { type ImageStyle, StyleSheet, type TextStyle, useColorScheme, type ViewStyle } from 'react-native';

import { type ColorScheme, type Colors, palettes } from './colors';

// The scheme comes from the phone. When the user picks "light" or "dark" in the
// settings, `applyThemeMode` (src/store/settings.ts) tells React Native, so this
// hook follows without any extra state.
export function useScheme(): ColorScheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

const variants = inks.map(ink => ({
  light: { ...palettes.light, brand: ink.color, accent: ink.color, tint: ink.color + '12' },
  dark: { ...palettes.dark, brand: ink.color, accent: ink.light, tint: ink.light + '20' },
}));
export function useColors(): Colors {
  const scheme = useScheme();
  const ink = usePersonal('ink');
  return variants[ink]?.[scheme] ?? palettes[scheme];
}

export function useTheme(): { scheme: ColorScheme; colors: Colors; isDark: boolean } {
  const scheme = useScheme();
  const colors = useColors();
  return useMemo(() => ({ scheme, colors, isDark: scheme === 'dark' }), [scheme, colors]);
}

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

// A StyleSheet that follows the theme:
//   const useStyles = makeStyles((colors) => ({ card: { backgroundColor: colors.surface } }));
//   function Card() { const styles = useStyles(); ... }
// The sheet is built once per scheme and then reused.
export function makeStyles<T extends NamedStyles<T>>(factory: (colors: Colors) => T | NamedStyles<T>): () => T {
  const cache = new WeakMap<Colors,T>();
  return function useStyles() {
    const colors = useColors();
    let sheet = cache.get(colors);
    if (!sheet) {
      sheet = StyleSheet.create(factory(colors) as T) as T;
      cache.set(colors,sheet);
    }
    return sheet as T;
  };
}
