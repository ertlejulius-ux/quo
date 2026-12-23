import { router } from 'expo-router';
import { ChevronRight, MapPin, Settings, SlidersHorizontal, UserPlus } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { IconButton } from '@/components/IconButton';
import { MyPhotos } from '@/components/MyPhotos';
import { Pressable } from '@/components/Pressable';
import { LoadingView } from '@/components/StateViews';
import { SubScreen } from '@/components/SubScreen';
import { usePhotoMap } from '@/hooks/choices';
import { useMyProfile } from '@/hooks/queries';
import { layout, makeStyles, spacing, useColors } from '@/theme';

// You: who you are, your places, your photos. Opened from the corner of Today.
export default function ProfileScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const me = useMyProfile().data;
  const map = usePhotoMap().data;
  const settings = (
    <IconButton icon={<Settings size={24} color={colors.text} />} onPress={() => router.push('/settings')} accessibilityLabel={t('settings.title')} />
  );
  if (!me) return <SubScreen title={t('profile.title')} right={settings}><LoadingView /></SubScreen>;

  const links = [
    { icon: MapPin, label: map ? t('success.places', { count: map.places_in_city, city: t(`cities.${me.city_id ?? 'vienna'}`) }) : t('tabs.map'), go: () => router.navigate('/map') },
    { icon: SlidersHorizontal, label: t('rules.title'), go: () => router.push('/rules') },
    { icon: UserPlus, label: t('friends.find'), go: () => router.push('/friends/add') },
  ];
  return (
    <SubScreen title={t('profile.title')} right={settings}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('settings.editProfile')} onPress={() => router.push('/settings/edit-profile')} style={styles.me}>
        <Avatar name={me.display_name ?? '?'} path={me.avatar_path} size={72} />
        <View style={styles.flex}>
          <AppText variant="title" numberOfLines={1}>{me.display_name}</AppText>
          <AppText variant="secondary" numberOfLines={1}>@{me.username}</AppText>
        </View>
      </Pressable>
      <View>
        {links.map(({ icon: Icon, label, go }) => (
          <Pressable key={label} accessibilityRole="button" onPress={go} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
            <Icon size={20} color={colors.accent} />
            <AppText variant="bodyStrong" style={styles.flex}>{label}</AppText>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
        ))}
      </View>
      <MyPhotos />
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  me: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.sm },
  flex: { flex: 1 },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: layout.minTouchSize + 10, borderTopWidth: 1, borderTopColor: colors.line },
}));
