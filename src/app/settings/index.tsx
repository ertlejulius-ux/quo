import { EmojiSheet } from '@/components/EmojiSheet';
import { inks, useEditStyle, usePersonal } from '@/store/style';
import { Check } from 'lucide-react-native';
import { feedback, stopHaptics } from '@/lib/haptics';
import { SegmentedControl } from '@/components/SegmentedControl';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { setPlaceSharing, shareDelayHours, usePlaceSharing } from '@/api/places';
import { refreshAfterCityChange, setTravelMode, useTravelMode } from '@/api/travel';
import { deleteMyAccount, updateMyProfile } from '@/api/profile';
import { useQueryClient } from '@tanstack/react-query';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { SettingsRow } from '@/components/SettingsRow';
import { SubScreen } from '@/components/SubScreen';
import i18n from '@/i18n';
import { versionLabel } from '@/lib/appInfo';
import { signOut } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { requestLocationPermission } from '@/lib/location';
import { cancelAllReminders, requestNotificationPermission } from '@/lib/notifications';
import { useFlag, useLinks, useStaffRole } from '@/store/remote';
import { useUserId } from '@/store/session';
import { type LanguageSetting, type ThemeMode, useSettingsStore } from '@/store/settings';
import { makeStyles, spacing } from '@/theme';

const LANGUAGES: LanguageSetting[] = ['system', 'de', 'en'];
const THEMES: ThemeMode[] = ['system', 'light', 'dark'];

export default function SettingsScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const userId = useUserId();
  const language = useSettingsStore((s) => s.language);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const edit = useEditStyle();
  const quick = usePersonal('quick');
  const inkIndex = usePersonal('ink');
  const [picking, setPicking] = useState(false);
  const showStories = usePersonal('stories');
  const haptics = useSettingsStore(s => s.haptics);
  const themeMode = useSettingsStore((s) => s.themeMode);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);
  const remindersEnabled = useSettingsStore((s) => s.remindersEnabled);
  const setRemindersEnabled = useSettingsStore((s) => s.setRemindersEnabled);
  const [deleting, setDeleting] = useState(false);
  const links = useLinks();
  const staffRole = useStaffRole();
  const invitesEnabled = useFlag('invites');
  const queryClient = useQueryClient();
  const sharing = usePlaceSharing();
  const travel = useTravelMode();
  const shopEnabled = useFlag('xp_shop');
  const emojiEnabled = useFlag('emoji_reactions');
  const storiesEnabled = useFlag('stories');

  async function onChangeLanguage(value: LanguageSetting) {
    setLanguage(value);
    // Quest texts come from the server in this language.
    if (userId) updateMyProfile(userId, { language: i18n.language }).catch(() => {});
  }

  async function onTogglePlaces(value: boolean) {
    try {
      await setPlaceSharing(value);
      await queryClient.invalidateQueries({ queryKey: ['placeSharing'] });
    } catch {
      Alert.alert(t('settings.sharePlacesFailed'));
    }
  }

  async function onToggleTravel(value: boolean) {
    try {
      if (value && !(await requestLocationPermission())) {
        Alert.alert(t('settings.travelDenied'), undefined, [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('proof.openSettings'), onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      await setTravelMode(value);
      await queryClient.invalidateQueries({ queryKey: ['travelMode'] });
      if (!value) await refreshAfterCityChange(); // back to the home city
    } catch {
      Alert.alert(t('settings.travelFailed'));
    }
  }

  async function onToggleReminders(value: boolean) {
    if (value) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        Alert.alert(t('settings.remindersDenied'), undefined, [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('proof.openSettings'), onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      setRemindersEnabled(true); // the Today screen schedules them
    } else {
      setRemindersEnabled(false);
      await cancelAllReminders();
    }
  }

  function onDeleteAccount() {
    Alert.alert(t('settings.deleteTitle'), t('settings.deleteText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.deleteConfirm'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteMyAccount();
            await cancelAllReminders();
            await signOut();
          } catch (e) {
            Alert.alert(errorMessage(e));
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  }

  return (
    <SubScreen title={t('settings.title')}>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('settings.profileSection')}
        </AppText>
        {shopEnabled && <SettingsRow label={t('settings.shop')} onPress={() => router.push('/settings/shop')} />}
        <SettingsRow label={t('settings.editProfile')} onPress={() => router.push('/settings/edit-profile')} />
        <SettingsRow label={t('settings.blockedUsers')} onPress={() => router.push('/settings/blocked')} />
        <SettingsRow
          label={t('settings.sharePlaces')}
          description={t('settings.sharePlacesText', { hours: shareDelayHours() })}
          value={sharing.data?.enabled ?? false}
          onValueChange={onTogglePlaces}
        />
        <SettingsRow
          label={t('settings.travel')}
          description={t('settings.travelText')}
          value={travel.data ?? false}
          onValueChange={onToggleTravel}
        />
        {invitesEnabled ? (
          <SettingsRow label={t('invite.title')} onPress={() => router.push('/invite-friends')} />
        ) : null}
      </Card>

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('settings.appearance')}
        </AppText>
        <SegmentedControl options={THEMES.map((m) => ({ value: m, label: t(`settings.themes.${m}`) }))} value={themeMode} onChange={setThemeMode} />
        <AppText variant="label" style={{ marginTop: spacing.sm }}>{t('settings.colorTitle')}</AppText>
        <View style={styles.swatches} accessibilityRole="radiogroup">
          {inks.map((ink, i) => {
            const selected = inkIndex === i;
            const name = i18n.language.startsWith('de') ? ink.de : ink.en;
            return (
              <Pressable key={ink.color} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ selected }}
                onPress={() => { feedback('tick'); edit({ ink: i }); }}
                style={[styles.swatch, { borderColor: selected ? ink.color : 'transparent' }]}>
                <View style={[styles.swatchInner, { backgroundColor: ink.color }]}>
                  {selected ? <Check size={18} color="#FFFFFA" strokeWidth={2.5} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        {emojiEnabled && <SettingsRow label={t('settings.quickReaction') + '  ' + quick} onPress={()=>setPicking(true)} />}
        {emojiEnabled && picking && <EmojiSheet selected={quick} close={()=>setPicking(false)} onSelect={glyph=>edit({quick:glyph})} />}
        {storiesEnabled ? (
          <SettingsRow label={t('settings.stories')} value={showStories} onValueChange={(v) => edit({ stories: v })} />
        ) : null}
        <SettingsRow
          label={t('settings.haptics')}
          value={haptics !== 'off'}
          onValueChange={(on) => {
            stopHaptics();
            useSettingsStore.getState().setHaptics(on ? 'strong' : 'off');
            if (on) feedback('tap');
          }}
        />
      </Card>

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('settings.language')}
        </AppText>
        <SegmentedControl options={LANGUAGES.map((l) => ({ value: l, label: t(`settings.languages.${l}`) }))} value={language} onChange={onChangeLanguage} />
      </Card>

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('settings.notifications')}
        </AppText>
        <SettingsRow
          label={t('settings.reminders')}
          description={t('settings.remindersText')}
          value={remindersEnabled}
          onValueChange={onToggleReminders}
        />
        <SettingsRow
          label={t('settings.pushCategories')}
          description={t('settings.pushCategoriesText')}
          onPress={() => router.push('/settings/notifications')}
        />
      </Card>

      {staffRole ? (
        <Card>
          <AppText variant="heading" accessibilityRole="header">
            {t('admin.title')}
          </AppText>
          <SettingsRow
            label={t('admin.open')}
            description={t(staffRole === 'admin' ? 'admin.roleAdmin' : 'admin.roleModerator')}
            onPress={() => router.push('/admin')}
          />
        </Card>
      ) : null}

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('settings.helpAndLegal')}
        </AppText>
        <SettingsRow label={t('settings.terms')} onPress={() => WebBrowser.openBrowserAsync(links.terms)} />
        <SettingsRow label={t('settings.privacy')} onPress={() => WebBrowser.openBrowserAsync(links.privacy)} />
        <SettingsRow label={t('tour.again')} onPress={() => router.push('/tour')} />
        <SettingsRow label={t('settings.support')} onPress={() => Linking.openURL(links.support)} />
      </Card>

      <Button title={t('settings.signOut')} variant="secondary" onPress={signOut} />
      <Button title={t('settings.deleteAccount')} variant="danger" onPress={onDeleteAccount} loading={deleting} />

      <AppText variant="label" style={styles.version}>
        {versionLabel()}
      </AppText>
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, padding: 3 },
  swatchInner: { flex: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  version: {
    textAlign: 'center',
    color: colors.muted,
  },
}));
