import { useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Logo } from './Logo';

type Props = {
  title: string;
  subtitle?: string;
  brand?: boolean; // show the quo wordmark instead of the title (Today only)
  headerRight?: ReactNode; // e.g. the streak pill
  children?: ReactNode;
  onRefresh?: () => Promise<unknown>; // pull down to reload
};

// Base layout for every tab screen: sand background, safe area, side margin 20, big title.
export function Screen({ title, subtitle, brand, headerRight, children, onRefresh }: Props) {
  const styles = useStyles();
  const [pulling, setPulling] = useState(false);
  const colors = useColors();
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        overScrollMode="never"
        alwaysBounceHorizontal={false}
        contentContainerStyle={styles.content}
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
            <Logo size={30} />
          ) : (
            <AppText variant="title" accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
          )}
          {headerRight}
        </View>
        {subtitle ? <AppText variant="secondary">{subtitle}</AppText> : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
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
  title: {
    flexShrink: 1,
  },
}));
