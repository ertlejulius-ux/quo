import { router } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, fonts, radius } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

export function NotificationBell({ unread }: { unread: number }) {
  const { t } = useTranslation();
  return (
    <View>
      <IconButton
        icon={<Bell size={24} color={colors.ink} />}
        onPress={() => router.push('/notifications')}
        accessibilityLabel={unread > 0 ? t('inbox.bellUnread', { count: unread }) : t('inbox.title')}
      />
      {unread > 0 ? (
        <View style={styles.badge} pointerEvents="none">
          <AppText style={styles.badgeText} maxFontSizeMultiplier={1.2}>
            {unread > 9 ? '9+' : unread}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: fonts.headingBold,
    fontSize: 11,
    lineHeight: 14,
    color: colors.paper,
  },
});
