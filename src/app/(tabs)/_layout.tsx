import { NativeTabs } from 'expo-router/native-tabs';
import { barHeight, nativeGlass } from '@/lib/glass';
import { type Href, router, usePathname } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { CalendarDays, Map, House, User, PanelsTopLeft } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, PanResponder, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { useFlag } from '@/store/remote';
import { useColors } from '@/theme';

// Today sits in the middle so it is the easiest tab to reach.
export const unstable_settings = { initialRouteName: 'index' };

const icons = { index: House, friends: PanelsTopLeft, map: Map, events: CalendarDays, profile: User };

function PillBar({ state, descriptors, emitter, navigateToTab, hide }: BottomTabBarProps & { hide: string[] }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && screenWidth >= 1024;
  const [width, setWidth] = useState(0);
  const [hidden, setHidden] = useState(Keyboard.isVisible());
  const [preview, setPreview] = useState<number>();
  const [x] = useState(() => new Animated.Value(0));
  const track = useRef<React.ComponentRef<typeof View>>(null);
  const [left, setLeft] = useState(20);
  // Tabs switched off by a flag are left out. `visible` keeps the real route index.
  const visible = state.routes.map((route, i) => ({ route, i })).filter(({ route }) => !hide.includes(route.name));
  const current = Math.max(0, visible.findIndex(({ i }) => i === state.index));
  const cell = width / visible.length;
  const active = preview ?? current;

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setHidden(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHidden(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    if (preview !== undefined) return;
    const animation = Animated.timing(x, {
      toValue: cell * current, duration: 185, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [cell, current, preview, x]);

  function select(position: number) {
    const target = visible[Math.min(visible.length - 1, Math.max(0, position))];
    if (!target) return;
    const event = emitter.emit({ type: 'tabPress', target: target.route.key, canPreventDefault: true });
    if (target.i !== state.index && !event.defaultPrevented) navigateToTab(target.route.key);
  }

  const position = (pageX: number) => Math.max(0, Math.min(width - cell, pageX - left - cell / 2));
  function drag(pageX: number) {
    const offset = position(pageX);
    x.setValue(offset);
    setPreview(Math.round(offset / cell));
  }
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => cell > 0 && Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: e => drag(e.nativeEvent.pageX),
    onPanResponderMove: e => drag(e.nativeEvent.pageX),
    onPanResponderRelease: e => {
      const index = Math.round(position(e.nativeEvent.pageX) / cell);
      setPreview(undefined);
      select(index);
    },
    onPanResponderTerminate: () => setPreview(undefined),
  });

  if (desktop) return (
    <View style={{ width: 216, padding: 18, gap: 8, justifyContent: 'center', backgroundColor: colors.bg }}>
      {visible.map(({ route }, i) => {
        const Icon = icons[route.name as keyof typeof icons];
        const selected = i === current;
        const color = selected ? colors.onDeep : colors.text;
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected }}
            onPress={() => select(i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
              borderRadius: 28, backgroundColor: selected ? colors.brand : 'transparent' }}>
            <Icon size={20} color={color} />
            <AppText variant="bodyStrong" style={{color}}>{descriptors[route.key].options.title}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
  if (hidden) return null;
  return (
    <View style={{ backgroundColor: colors.bg, paddingBottom: Math.max(10, insets.bottom), paddingHorizontal: 14 }}>
      <View style={{ borderRadius: barHeight / 2, padding: 6, backgroundColor: colors.surface }}>
        <View ref={track} collapsable={false} {...swipe.panHandlers}
          onLayout={e => {
            setWidth(e.nativeEvent.layout.width);
            track.current?.measureInWindow(setLeft);
          }}
          style={{ flexDirection: 'row', height: 48 }}>
          {cell > 0 && <Animated.View pointerEvents="none" style={{
            position: 'absolute', left: 0, top: 0, height: 48, width: cell,
            borderRadius: 24, backgroundColor: colors.brand, transform: [{ translateX: x }],
          }} />}
          {visible.map(({ route }, i) => {
            const Icon = icons[route.name as keyof typeof icons];
            return (
              <Pressable key={route.key} accessibilityRole="tab"
                accessibilityLabel={descriptors[route.key].options.title}
                accessibilityState={{ selected: current === i }}
                onPress={() => select(i)}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Icon size={22} strokeWidth={1.8} color={active === i ? colors.onDeep : colors.muted} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function TabNavigator({ showEvents }: { showEvents: boolean }) {
  const colors = useColors();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  if (nativeGlass) {
    return (
      <NativeTabs tintColor={colors.accent}>
        <NativeTabs.Trigger name="friends">
          <NativeTabs.Trigger.Label hidden>{t('tabs.friends')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'rectangle.stack', selected: 'rectangle.stack.fill' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="map">
          <NativeTabs.Trigger.Label hidden>{t('tabs.map')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label hidden>{t('tabs.today')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="events" hidden={!showEvents}>
          <NativeTabs.Trigger.Label hidden>{t('tabs.events')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'calendar.circle', selected: 'calendar.circle.fill' }} />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="profile">
          <NativeTabs.Trigger.Label hidden>{t('tabs.profile')}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} />
        </NativeTabs.Trigger>
      </NativeTabs>
    );
  }
  return (
    <Tabs backBehavior="initialRoute" tabBar={props => <PillBar {...props} hide={showEvents ? [] : ['events']} />}
      screenOptions={{ tabBarPosition: Platform.OS === 'web' && width >= 1024 ? 'left' : 'bottom', headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="friends" options={{ title: t('tabs.friends') }} />
      <Tabs.Screen name="map" options={{ title: t('tabs.map') }} />
      <Tabs.Screen name="index" options={{ title: t('tabs.today') }} />
      <Tabs.Screen name="events" options={{ title: t('tabs.events'), href: showEvents ? undefined : null }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}

// Left to right: feed, map, Today, events, profile. Today sits in the middle.
const ORDER = ['/friends', '/map', '/', '/events', '/profile'];
const EDGE = 28; // on the map a swipe has to start at the edge, otherwise it pans the map

// Swipe sideways anywhere on a page to go to the next tab. Children that scroll
// sideways or react to touches claim the gesture first (bubbling phase).
function SwipeBetweenTabs({ showEvents, children }: { showEvents: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const pan = useMemo(() => {
    const tabs = ORDER.filter((path) => showEvents || path !== '/events');
    const at = tabs.indexOf(pathname);
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => {
        if (at < 0) return false;
        if (Math.abs(g.dx) < 24 || Math.abs(g.dx) < Math.abs(g.dy) * 2.2) return false;
        return pathname !== '/map' || g.x0 < EDGE || g.x0 > width - EDGE;
      },
      onPanResponderRelease: (_, g) => {
        if (at < 0 || (Math.abs(g.dx) < 60 && Math.abs(g.vx) < 0.5)) return;
        const next = tabs[at + (g.dx < 0 ? 1 : -1)];
        if (next) router.navigate(next as Href);
      },
    });
  }, [pathname, showEvents, width]);

  return (
    <View style={{ flex: 1, flexDirection: Platform.OS === 'web' ? 'row' : 'column' }} {...pan.panHandlers}>
      {children}
    </View>
  );
}

export default function TabLayout() {
  // Events holds campus quests, so it stays while any of its parts is on.
  const campus = useFlag('campus');
  const cityEvents = useFlag('city_events');
  const weekend = useFlag('weekend');
  const showEvents = campus || cityEvents || weekend;
  return (
    <SwipeBetweenTabs showEvents={showEvents}>
      <TabNavigator showEvents={showEvents} />
    </SwipeBetweenTabs>
  );
}
