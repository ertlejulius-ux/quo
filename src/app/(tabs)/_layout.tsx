import { barHeight } from '@/lib/glass';
import { Tabs } from 'expo-router/js-tabs';
import { TopTabs, type MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { CalendarDays, Map, House, User, PanelsTopLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { useFlag } from '@/store/remote';
import { useColors } from '@/theme';

// Left to right: feed, map, Today, events, profile. Today sits in the middle.
export const unstable_settings = { initialRouteName: 'index' };

const icons = { index: House, friends: PanelsTopLeft, map: Map, events: CalendarDays, profile: User };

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
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [hidden, setHidden] = useState(Keyboard.isVisible());
  const count = state.routes.length;
  const current = state.index;
  const cell = width / Math.max(1, count);
  // Without a pager (web sidebar) the pill is moved by a short animation instead.
  const [still] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setHidden(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHidden(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    if (position) return;
    const animation = Animated.timing(still, { toValue: current, duration: 185, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [current, position, still]);

  function select(index: number) {
    const target = state.routes[index];
    if (!target) return;
    const event = emitter.emit({ type: 'tabPress', target: target.key, canPreventDefault: true });
    if (index !== state.index && !event.defaultPrevented) navigateToTab(target.key);
  }

  if (sidebar) return (
    <View style={{ width: 216, padding: 18, gap: 8, justifyContent: 'center', backgroundColor: colors.bg }}>
      {state.routes.map((route, i) => {
        const Icon = icons[route.name as keyof typeof icons];
        const selected = i === current;
        const color = selected ? colors.onDeep : colors.text;
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected }}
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
  const translateX = cell > 0 && count > 1
    ? progress.interpolate({ inputRange: range, outputRange: range.map((i) => i * cell), extrapolate: 'clamp' })
    : 0;
  return (
    <View style={{ backgroundColor: colors.bg, paddingBottom: Math.max(10, insets.bottom), paddingHorizontal: 14 }}>
      <View style={{ borderRadius: barHeight / 2, padding: 6, backgroundColor: colors.surface }}>
        <View
          onLayout={e => setWidth(e.nativeEvent.layout.width)}
          style={{ flexDirection: 'row', height: 48 }}>
          {cell > 0 && <Animated.View pointerEvents="none" style={{
            position: 'absolute', left: 0, top: 0, height: 48, width: cell,
            borderRadius: 24, backgroundColor: colors.brand, transform: [{ translateX }],
          }} />}
          {state.routes.map((route, i) => {
            const Icon = icons[route.name as keyof typeof icons];
            return (
              <Pressable key={route.key} accessibilityRole="tab"
                accessibilityLabel={descriptors[route.key].options.title}
                accessibilityState={{ selected: current === i }}
                onPress={() => select(i)}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Icon size={22} strokeWidth={1.8} color={current === i ? colors.onDeep : colors.muted} />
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

  // Wide web window: sidebar instead of a pager.
  if (Platform.OS === 'web' && width >= 1024) {
    return (
      <Tabs backBehavior="initialRoute" tabBar={props => <PillBar {...(props as unknown as BarProps)} sidebar />}
        screenOptions={{ tabBarPosition: 'left', headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
        <Tabs.Screen name="friends" options={{ title: t('tabs.friends') }} />
        <Tabs.Screen name="map" options={{ title: t('tabs.map') }} />
        <Tabs.Screen name="index" options={{ title: t('tabs.today') }} />
        <Tabs.Screen name="events" options={{ title: t('tabs.events'), href: showEvents ? undefined : null }} />
        <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
      </Tabs>
    );
  }

  // Phones: the pages follow the finger and the pill moves with them, like swiping between stories.
  return (
    <TopTabs
      backBehavior="initialRoute"
      tabBarPosition="bottom"
      tabBar={props => <PillBar {...(props as unknown as BarProps)} />}
      screenOptions={{
        swipeEnabled: true,
        lazy: true,
        lazyPreloadDistance: 1,
        sceneStyle: { backgroundColor: colors.bg },
      }}>
      <TopTabs.Screen name="friends" options={{ title: t('tabs.friends') }} />
      {/* A map pans with the finger, so the pages stay put while it is open. Swiping onto it still works. */}
      <TopTabs.Screen name="map" options={{ title: t('tabs.map'), swipeEnabled: false }} />
      <TopTabs.Screen name="index" options={{ title: t('tabs.today') }} />
      <TopTabs.Protected guard={showEvents}>
        <TopTabs.Screen name="events" options={{ title: t('tabs.events') }} />
      </TopTabs.Protected>
      <TopTabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </TopTabs>
  );
}

export default function TabsLayout() {
  const campus = useFlag('campus');
  const cityEvents = useFlag('city_events');
  const weekend = useFlag('weekend');
  return <TabNavigator showEvents={campus || cityEvents || weekend} />;
}
