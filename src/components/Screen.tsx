import { useState, type ReactNode } from 'react';
import { Animated, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { Pressable } from '@/components/Pressable';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { barHeight, nativeGlass, useTabBarSpace } from '@/lib/glass';
import { useTabSwipe } from '@/lib/tabSwipe';

import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Logo } from './Logo';

type Props = {
  title: string;
  subtitle?: string;
  detail?: { title: string; content: ReactNode };
  headerRight?: ReactNode; // e.g. the streak pill
  children?: ReactNode;
  onRefresh?: () => Promise<unknown>; // pull down to reload
  scroll?: boolean; // false: a fixed page that does not scroll
  bleed?: boolean; // fixed page whose content goes down to just above the tab bar (map)
  swipeTabs?: boolean; // false: sideways swipes belong to the page (event cards); edges still switch tabs
};

// Base layout for every tab screen: the same top everywhere (mark left, actions right),
// side margin 20, room for the floating tab bar at the bottom.
export function Screen({ title, detail, subtitle, headerRight, children, onRefresh, scroll = true, swipeTabs = true, bleed = false }: Props) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const column = { maxWidth: width >= 1024 ? 560 : 520 };
  const [expanded, setExpanded] = useState(false);
  const showing = expanded && !!detail;
  const [pulling, setPulling] = useState(false);
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // Apple's tab bar insets the scroll view itself; our floating bar needs room.
  const barSpace = useTabBarSpace();
  const tabSpace = nativeGlass ? 0 : barSpace;
  const swipe = useTabSwipe(swipeTabs);

  const header = (
    <View style={styles.header}>
      {/* Same top on every tab: the mark, the page name only for screen readers. */}
      <View accessible accessibilityRole="header" accessibilityLabel={title}>
        <Logo size={30} />
      </View>
      <View style={styles.actions}>
        {detail && <Pressable accessibilityRole="button" accessibilityState={{ expanded: showing }}
          style={styles.switcher} onPress={() => setExpanded(!showing)}>
          <AppText variant="secondary" style={{ color: colors.accent }}>{detail.title}</AppText>
        </Pressable>}
        {headerRight}
      </View>
    </View>
  );

  // A fixed page (map, events): nothing scrolls, the content fills the space
  // between the top and the tab bar.
  const fixed = (
    <View style={[styles.content, column, styles.fixed, {
      paddingTop: spacing.sm + (nativeGlass ? insets.top : 0),
      // bleed: ends just above the tab bar with a small gap (Apple's bar is about 49pt above the safe area).
      paddingBottom: bleed
        ? (nativeGlass ? insets.bottom + 49 : barHeight + Math.max(10, insets.bottom)) + spacing.sm
        : nativeGlass ? insets.bottom + 72 : tabSpace,
    }]}>
      {header}
      {subtitle ? <AppText variant="secondary">{subtitle}</AppText> : null}
      {children}
    </View>
  );

  const page = (
    <ScrollView
      style={showing ? { display: 'none' } : undefined}
      overScrollMode="never"
      alwaysBounceHorizontal={false}
      contentInsetAdjustmentBehavior={nativeGlass ? 'automatic' : 'never'}
      contentContainerStyle={[styles.content, column, { paddingBottom: spacing.xxxl + tabSpace }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              void onRefresh().finally(() => setPulling(false));
            }}
            tintColor={colors.text}
            colors={[colors.text]}
          />
        ) : undefined
      }
    >
      {header}
      {subtitle ? <AppText variant="secondary">{subtitle}</AppText> : null}
      {children}
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={nativeGlass ? [] : ['top']}>
      <GestureDetector gesture={swipe.gesture}>
        <Animated.View style={[styles.flex, swipe.style]}>
          {scroll ? page : fixed}
          {showing && (
            <View style={{ flex: 1, paddingTop: nativeGlass ? insets.top : 0 }}>
              <View style={[styles.header, { paddingHorizontal: layout.screenPadding }]}>
                <AppText variant="title" accessibilityRole="header" style={styles.title}>{detail.title}</AppText>
                <Pressable accessibilityRole="button" style={styles.switcher} onPress={() => setExpanded(false)}>
                  <AppText variant="secondary" style={{ color: colors.accent }}>{'‹ ' + title}</AppText>
                </Pressable>
              </View>
              <ScrollView contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled"
                contentContainerStyle={[styles.content, column, { paddingBottom: spacing.xxxl + (nativeGlass ? insets.bottom + 90 : tabSpace) }]}>
                {detail.content}
              </ScrollView>
            </View>
          )}
        </Animated.View>
      </GestureDetector>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: { flex: 1 },
  fixed: { flex: 1 },
  content: {
    width: '100%',
    flexGrow: 1,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 44,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  switcher: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  title: {
    flexShrink: 1,
  },
}));
