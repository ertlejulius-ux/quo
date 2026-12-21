import { nativeGlass } from '@/lib/glass';
import { useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Logo } from './Logo';

type Props = {
  title: string;
  subtitle?: string;
  detail?: { title: string; content: ReactNode };
  brand?: boolean; // show the quo wordmark instead of the title (Today only)
  headerRight?: ReactNode; // e.g. the streak pill
  children?: ReactNode;
  onRefresh?: () => Promise<unknown>; // pull down to reload
};

// Base layout for every tab screen: sand background, safe area, side margin 20, big title.
export function Screen({ title, detail, subtitle, brand, headerRight, children, onRefresh }: Props) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const column = { maxWidth: width >= 1024 ? 560 : 520 };
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);
  const showing = expanded && !!detail;
  const [pulling, setPulling] = useState(false);
  const colors = useColors();
  return (
    <SafeAreaView style={styles.safeArea} edges={nativeGlass ? [] : ['top']}>
      <ScrollView
        style={showing ? { display: 'none' } : undefined}
        overScrollMode="never"
        alwaysBounceHorizontal={false}
        contentInsetAdjustmentBehavior={nativeGlass ? 'automatic' : 'never'}
        contentContainerStyle={[styles.content, column]}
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
        <View style={styles.header}>
          {brand ? (
            <Logo size={40} />
          ) : (
            <AppText variant="title" accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
          )}
          <View style={styles.actions}>
            {detail && <Pressable accessibilityRole="button" accessibilityState={{ expanded: showing }}
              style={styles.switcher} onPress={() => setExpanded(!showing)}>
              <AppText variant="secondary" style={{ color: colors.accent }}>{detail.title}</AppText>
            </Pressable>}
            {headerRight}
          </View>
        </View>
        {subtitle ? <AppText variant="secondary">{subtitle}</AppText> : null}
        {children}
      </ScrollView>
      {showing && (
        <View style={{ flex: 1, paddingTop: nativeGlass ? insets.top : 0 }}>
          <View style={[styles.header, { paddingHorizontal: layout.screenPadding }]}>
            <AppText variant="title" accessibilityRole="header" style={styles.title}>{detail.title}</AppText>
            <Pressable accessibilityRole="button" style={styles.switcher} onPress={() => setExpanded(false)}>
              <AppText variant="secondary" style={{ color: colors.accent }}>{'‹ ' + title}</AppText>
            </Pressable>
          </View>
          <ScrollView contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, column, nativeGlass && { paddingBottom: insets.bottom + 90 }]}>
            {detail.content}
          </ScrollView>
        </View>
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    width: '100%',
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
