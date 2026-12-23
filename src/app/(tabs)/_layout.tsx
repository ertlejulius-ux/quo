import { GlassSurface } from '@/components/GlassSurface';
import { barHeight, nativeGlass, useGlassEnabled } from '@/lib/glass';
import { NativeTabs } from 'expo-router/native-tabs';
import { feedback } from '@/lib/haptics';
import { Tabs } from 'expo-router/js-tabs';
import { TopTabs, type MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { CalendarDays, Map, House, PanelsTopLeft } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Keyboard, PanResponder, Platform, useWindowDimensions, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Guide, useGuiding } from '@/components/Guide';
import { Questions } from '@/components/Questions';
import { useEventsTab } from '@/hooks/useEventsTab';
import { useTravelCity } from '@/hooks/useTravelCity';
import { swipeEnded, swipeStarted } from '@/lib/swipeGuard';
import { type GuideId, guideRef, setGuideBox } from '@/store/guide';
import { useColors } from '@/theme';

// Left to right: Today, feed, map, events. The quest comes first, then the photos of it, then
// where they were taken. The profile opens from the corner of Today.
export const unstable_settings = { initialRouteName: 'index' };

const icons = { index: House, friends: PanelsTopLeft, map: Map, events: CalendarDays };

// The little bit of the navigators' tab bar props that the pill needs. Both the pager and the
// classic tabs fit it.
type BarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string } }>;
  emitter: { emit: (event: { type: 'tabPress' | 'tabLongPress'; target: string; canPreventDefault?: boolean }) => { defaultPrevented?: boolean } };
  navigateToTab: (routeKey: string) => void;
  // Page position while swiping (0 = first tab). The pill follows the finger.
  position?: MaterialTopTabBarProps['position'];
};

function PillBar({ state, descriptors, emitter, navigateToTab, position, sidebar }: BarProps & { sidebar?: boolean }) {
  const colors = useColors();
  const glass = useGlassEnabled();
  const calm = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [left, setLeft] = useState(0);
  const track = useRef<React.ComponentRef<typeof View>>(null);
  const [hidden, setHidden] = useState(Keyboard.isVisible());
  const [preview, setPreview] = useState<number>();
  const count = state.routes.length;
  const current = state.index;
  const cell = width / Math.max(1, count);
  // Without a pager (web sidebar) the pill is moved by a short animation instead.
  const [still] = useState(() => new Animated.Value(0));
  // While a finger slides along the bar, the pill sits under the finger.
  const [scrub] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setHidden(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHidden(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    if (position) return;
    const animation = Animated.timing(still, { toValue: current, duration: calm ? 0 : 185, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [calm, current, position, still]);

  function select(index: number) {
    const target = state.routes[Math.min(count - 1, Math.max(0, index))];
    if (!target) return;
    const event = emitter.emit({ type: 'tabPress', target: target.key, canPreventDefault: true });
    if (target.key !== state.routes[state.index]?.key && !event.defaultPrevented) navigateToTab(target.key);
  }

  const offset = (pageX: number) => Math.max(0, Math.min(width - cell, pageX - left - cell / 2));
  function drag(pageX: number) {
    const x = offset(pageX);
    scrub.setValue(x);
    const next = Math.round(x / cell);
    if (next !== preview) feedback('tick');
    setPreview(next);
  }
  const slide = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => cell > 0 && Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: (e) => drag(e.nativeEvent.pageX),
    onPanResponderMove: (e) => drag(e.nativeEvent.pageX),
    onPanResponderRelease: (e) => {
      const index = Math.round(offset(e.nativeEvent.pageX) / cell);
      setPreview(undefined);
      select(index);
    },
    onPanResponderTerminate: () => setPreview(undefined),
  });

  if (sidebar) return (
    <View style={{ width: 216, padding: 18, gap: 8, justifyContent: 'center', backgroundColor: colors.bg }}>
      {state.routes.map((route, i) => {
        const Icon = icons[route.name as keyof typeof icons];
        const selected = i === current;
        const color = selected ? colors.onDeep : colors.text;
        return (
          <Pressable key={route.key} ref={route.name === 'index' ? undefined : guideRef(route.name as GuideId)} accessibilityRole="tab" accessibilityState={{ selected }}
            onPress={() => select(i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
              borderRadius: 28, backgroundColor: selected ? colors.brand : 'transparent' }}>
            <Icon size={20} color={color} />
            <AppText variant="bodyStrong" style={{ color }}>{descriptors[route.key].options.title}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
  if (hidden) return null;

  const progress = (position ?? still) as Animated.Value;
  const range = state.routes.map((_, i) => i);
  const follow = cell > 0 && count > 1
    ? progress.interpolate({ inputRange: range, outputRange: range.map((i) => i * cell), extrapolate: 'clamp' })
    : 0;
  const active = preview ?? current;
  return (
    // Floats above the pages, so content scrolls underneath the glass.
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0,
      paddingBottom: Math.max(10, insets.bottom), paddingHorizontal: 14 }}>
      <View style={[{ borderRadius: barHeight / 2, padding: 6 }, glass ? null : {
        backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
        shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 3,
      }]}>
        {glass ? <GlassSurface radius={barHeight / 2} /> : null}
        <View ref={track} collapsable={false} {...slide.panHandlers}
          onLayout={e => {
            setWidth(e.nativeEvent.layout.width);
            track.current?.measureInWindow((x) => setLeft(x));
          }}
          style={{ flexDirection: 'row', height: 48 }}>
          {cell > 0 && <Animated.View pointerEvents="none" style={{
            position: 'absolute', left: 0, top: 0, height: 48, width: cell,
            borderRadius: 24, backgroundColor: colors.brand,
            transform: [{ translateX: preview !== undefined ? scrub : follow }],
          }} />}
          {state.routes.map((route, i) => {
            const Icon = icons[route.name as keyof typeof icons];
            return (
              <Pressable key={route.key} ref={route.name === 'index' ? undefined : guideRef(route.name as GuideId)} accessibilityRole="tab"
                accessibilityLabel={descriptors[route.key].options.title}
                accessibilityState={{ selected: current === i }}
                onPress={() => select(i)}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Icon size={22} strokeWidth={1.8} color={active === i ? colors.onDeep : colors.text} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

// Apple does not tell where the buttons of its tab bar are. They share the floating bar
// evenly, so the guide can work it out closely enough for a circle around the icon.
function useAppleBarPlaces(showEvents: boolean) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!nativeGlass) return;
    const tabs: (GuideId | null)[] = [null, 'friends', 'map', ...(showEvents ? ['events' as const] : [])];
    const cell = Math.min(92, (width - 50) / tabs.length);
    tabs.forEach((id, i) => {
      if (id) setGuideBox(id, { x: width / 2 + (i + 0.5 - tabs.length / 2) * cell - 26, y: height - (insets.bottom ? 52 : 40) - 22, width: 52, height: 44 });
    });
  }, [width, height, insets.bottom, showEvents]);
}

function TabNavigator({ showEvents }: { showEvents: boolean }) {
  const colors = useColors();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();

  // iOS 26: Apple's own Liquid Glass tab bar (slide along it, switch fast). A sideways
  // swipe on a page switches tabs too (see useTabSwipe in Screen).
  if (nativeGlass) {
    return (
        <NativeTabs tintColor={colors.accent}>
          <NativeTabs.Trigger name="index">
            <NativeTabs.Trigger.Label hidden>{t('tabs.today')}</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="friends">
            <NativeTabs.Trigger.Label hidden>{t('tabs.friends')}</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={{ default: 'rectangle.stack', selected: 'rectangle.stack.fill' }} />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="map">
            <NativeTabs.Trigger.Label hidden>{t('tabs.map')}</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="events" hidden={!showEvents}>
            <NativeTabs.Trigger.Label hidden>{t('tabs.events')}</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={{ default: 'calendar.circle', selected: 'calendar.circle.fill' }} />
          </NativeTabs.Trigger>
        </NativeTabs>
    );
  }

  // Wide web window: sidebar instead of a pager.
  if (Platform.OS === 'web' && width >= 1024) {
    return (
      <Tabs backBehavior="initialRoute" tabBar={props => <PillBar {...(props as unknown as BarProps)} sidebar />}
        screenOptions={{ tabBarPosition: 'left', headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
        <Tabs.Screen name="index" options={{ title: t('tabs.today') }} />
        <Tabs.Screen name="friends" options={{ title: t('tabs.friends') }} />
        <Tabs.Screen name="map" options={{ title: t('tabs.map') }} />
        <Tabs.Screen name="events" options={{ title: t('tabs.events'), href: showEvents ? undefined : null }} />
      </Tabs>
    );
  }

  // Android and older iPhones: the pages follow the finger and the neighbour page slides in, like Instagram.
  // The bar floats on top as the only glass layer (controls), the pages stay solid (content).
  return (
    <TopTabs
      backBehavior="initialRoute"
      tabBarPosition="bottom"
      tabBar={props => <PillBar {...(props as unknown as BarProps)} />}
      screenListeners={{ swipeStart: swipeStarted, swipeEnd: swipeEnded }}
      screenOptions={{
        swipeEnabled: true,
        lazy: true,
        lazyPreloadDistance: 1,
        sceneStyle: { backgroundColor: colors.bg },
      }}>
      <TopTabs.Screen name="index" options={{ title: t('tabs.today') }} />
      <TopTabs.Screen name="friends" options={{ title: t('tabs.friends') }} />
      {/* The map tab shows a small preview; the real map opens full screen on tap. */}
      <TopTabs.Screen name="map" options={{ title: t('tabs.map') }} />
      <TopTabs.Protected guard={showEvents}>
        <TopTabs.Screen name="events" options={{ title: t('tabs.events') }} />
      </TopTabs.Protected>
    </TopTabs>
  );
}

export default function TabsLayout() {
  useTravelCity();
  const showEvents = useEventsTab();
  const guiding = useGuiding();
  useAppleBarPlaces(showEvents);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} importantForAccessibility={guiding ? 'no-hide-descendants' : 'auto'}>
        <TabNavigator showEvents={showEvents} />
      </View>
      <Guide />
      <Questions />
    </View>
  );
}

