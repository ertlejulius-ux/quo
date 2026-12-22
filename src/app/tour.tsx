import { CalendarDays, House, Map, PanelsTopLeft, User, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { Pressable } from '@/components/Pressable';
import { TourPreview } from '@/components/TourPreview';
import { feedHours, shareDelayHours } from '@/api/places';
import { useEventsTab } from '@/hooks/useEventsTab';
import { feedback } from '@/lib/haptics';
import { goBack } from '@/lib/nav';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

// In the order of the tab bar. The tour starts with Today and then goes left to right.
const BAR = ['feed', 'map', 'today', 'events', 'profile'] as const;
const ORDER = ['today', 'feed', 'map', 'events', 'profile'] as const;
type Tab = (typeof BAR)[number];

const icons = { today: House, feed: PanelsTopLeft, map: Map, events: CalendarDays, profile: User };

// Short tour of the tabs. Opens once after the sign-up and again from the settings.
export default function TourScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const userId = useUserId();
  const showEvents = useEventsTab();
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);
  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const visible = (tab: Tab) => tab !== 'events' || showEvents;
  const pages = ORDER.filter(visible);
  const current = pages[Math.min(index, pages.length - 1)];
  const last = index >= pages.length - 1;

  useEffect(() => {
    if (userId) useSettingsStore.getState().setTourSeen(userId);
  }, [userId]);

  function go(next: number) {
    setIndex(next);
    pager.current?.scrollTo({ x: next * width, animated: true });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <AppText variant="label" accessibilityLabel={t('tour.stepA11y', { step: index + 1, total: pages.length })}>
          {`${index + 1}/${pages.length}`}
        </AppText>
        <IconButton icon={<X size={24} color={colors.text} />} onPress={goBack} accessibilityLabel={t('tour.skip')} />
      </View>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.pager}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        onMomentumScrollEnd={(e) => {
          if (width) setIndex(Math.max(0, Math.min(pages.length - 1, Math.round(e.nativeEvent.contentOffset.x / width))));
        }}
      >
        {width > 0 &&
          pages.map((tab) => {
            return (
              <View
                key={tab}
                style={[styles.page, { width }]}
                accessibilityElementsHidden={tab !== current}
                importantForAccessibility={tab === current ? 'auto' : 'no-hide-descendants'}
              >
                <View style={styles.poster}>
                  <TourPreview tab={tab} />
                </View>
                <View style={styles.texts}>
                  <AppText variant="display" accessibilityRole="header">{t(`tour.${tab}.title`)}</AppText>
                  <AppText variant="body">
                    {t(`tour.${tab}.text`, { hours: tab === 'map' ? shareDelayHours() : feedHours() })}
                  </AppText>
                </View>
              </View>
            );
          })}
      </ScrollView>

      <View style={styles.footer}>
        {/* The tab bar in small: shows where the page is, tap to jump. */}
        <View style={styles.bar}>
          {BAR.filter(visible).map((tab) => {
            const Icon = icons[tab];
            const active = tab === current;
            return (
              <Pressable
                key={tab}
                onPress={() => { feedback('tick'); go(pages.indexOf(tab)); }}
                accessibilityRole="button"
                accessibilityLabel={t(`tour.${tab}.title`)}
                accessibilityState={{ selected: active }}
                style={[styles.tab, active && styles.tabActive]}
              >
                <Icon size={24} color={active ? colors.onDeep : colors.muted} />
              </Pressable>
            );
          })}
        </View>
        <Button title={t(last ? 'tour.done' : 'common.continue')} onPress={() => (last ? goBack() : go(index + 1))} />
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: layout.screenPadding,
    paddingRight: layout.screenPadding - spacing.sm,
    paddingVertical: spacing.sm,
  },
  pager: { flex: 1 },
  page: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    gap: spacing.xxl,
  },
  poster: {
    flex: 1,
    minHeight: 100,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    borderRadius: radius.poster,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { width: '100%', maxWidth: 520, minHeight: 156, alignSelf: 'center', gap: spacing.sm },
  footer: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.lg,
  },
  bar: { flexDirection: 'row', justifyContent: 'space-between' },
  tab: {
    flex: 1,
    height: layout.minTouchSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: colors.brand },
}));
