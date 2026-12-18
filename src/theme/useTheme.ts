import { useMemo } from 'react';
import { type ImageStyle, StyleSheet, type TextStyle, useColorScheme, type ViewStyle } from 'react-native';

import { type ColorScheme, type Colors, palettes } from './colors';

// The scheme comes from the phone. When the user picks "light" or "dark" in the
// settings, `applyThemeMode` (src/store/settings.ts) tells React Native, so this
// hook follows without any extra state.
export function useScheme(): ColorScheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

export function useColors(): Colors {
  return palettes[useScheme()];
}

export function useTheme(): { scheme: ColorScheme; colors: Colors; isDark: boolean } {
  const scheme = useScheme();
  return useMemo(() => ({ scheme, colors: palettes[scheme], isDark: scheme === 'dark' }), [scheme]);
}

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

// A StyleSheet that follows the theme:
//   const useStyles = makeStyles((colors) => ({ card: { backgroundColor: colors.surface } }));
//   function Card() { const styles = useStyles(); ... }
// The sheet is built once per scheme and then reused.
export function makeStyles<T extends NamedStyles<T>>(factory: (colors: Colors) => T | NamedStyles<T>): () => T {
  const cache: Partial<Record<ColorScheme, T>> = {};
  return function useStyles() {
    const scheme = useScheme();
    let sheet = cache[scheme];
    if (!sheet) {
      sheet = StyleSheet.create(factory(palettes[scheme]) as T) as T;
      cache[scheme] = sheet;
    }
    return sheet as T;
  };
}
