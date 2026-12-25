import '@/i18n'; // starts the translations before any screen renders

import { QueryClientProvider } from '@tanstack/react-query';

import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppEffects } from '@/components/AppEffects';
import { Button } from '@/components/Button';
import { LockEscape } from '@/components/LockEscape';
import { RemoteGate } from '@/components/RemoteGate';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useMyProfile } from '@/hooks/queries';
import { signOut } from '@/lib/auth';
import { queryClient } from '@/lib/queryClient';
import { useStaffRole } from '@/store/remote';
import { startSessionListener, useSessionStore } from '@/store/session';
import '@/store/settings'; // loads the saved language setting
import { layout, makeStyles, useColors } from '@/theme';

// Expo Router shows this instead of a blank screen when a screen crashes.
export { CrashScreen as ErrorBoundary } from '@/components/CrashScreen';

// Keep the splash screen visible until login and profile are loaded.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {


  useEffect(() => startSessionListener(), []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="auto" />
        <RemoteGate>
          <RootNavigator />
        </RemoteGate>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const session = useSessionStore((s) => s.session);
  const sessionReady = useSessionStore((s) => s.initialized);
  const profile = useMyProfile();
  const staffRole = useStaffRole();

  const loggedIn = !!session;
  const profileReady = !loggedIn || profile.isSuccess || profile.isError;
  const ready = sessionReady && profileReady;

  const ageBlocked = !!profile.data?.age_blocked;
  const onboarded = !!profile.data?.onboarding_completed_at;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  // Before the first screen the splash screen is still visible; later (e.g. right
  // after login while the profile loads) we show a small spinner.
  if (!ready) {
    return (
      <View style={styles.loading}>
        <LoadingView />
      </View>
    );
  }

  // Logged in, but the profile could not be loaded (e.g. no internet).
  if (loggedIn && profile.isError && !profile.data) {
    return (
      <View style={styles.errorScreen}>
        <ErrorView error={profile.error} onRetry={() => profile.refetch()} />
        <LockEscape />
        <Button title={t('settings.signOut')} variant="ghost" onPress={signOut} />
      </View>
    );
  }

  const inApp = loggedIn && !ageBlocked && onboarded;

  return (
    <>
      {inApp ? <AppEffects /> : null}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        {/* Not logged in: welcome + login */}
        <Stack.Protected guard={!loggedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>

        {/* Under 18: no access */}
        <Stack.Protected guard={loggedIn && ageBlocked}>
          <Stack.Screen name="blocked" />
        </Stack.Protected>

        {/* Logged in, onboarding not finished */}
        <Stack.Protected guard={loggedIn && !ageBlocked && !onboarded}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>

        {/* The real app */}
        <Stack.Protected guard={inApp}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="quest/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="quest/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="quest/success" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          {/* Full screen: inside a card the keyboard is measured wrongly and covers the field. */}
          <Stack.Screen name="completion/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="map-full" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="friends/add" options={{ presentation: 'modal' }} />
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/edit-profile" />
          <Stack.Screen name="settings/blocked" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="user/[id]" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="archive" />
          <Stack.Screen name="events-all" />
          <Stack.Screen name="rules" />
          <Stack.Screen name="ask" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="share" options={{ presentation: 'modal' }} />
          <Stack.Screen name="home" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="setup" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="groups/index" />
          <Stack.Screen name="groups/[id]" />
          <Stack.Screen name="invite-friends" options={{ presentation: 'modal' }} />
        </Stack.Protected>

        {/* Admin area: only for staff (the server checks every action again) */}
        <Stack.Protected guard={inApp && !!staffRole}>
          <Stack.Screen name="admin" />
        </Stack.Protected>

        {/* Invite links work in every state */}
        <Stack.Screen name="invite/[code]" />
      </Stack>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  loading: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  errorScreen: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    padding: layout.screenPadding,
  },
}));
