import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { BadgeExclamationPoint, Info, Megaphone, PartyPopper, X } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Announcement } from '@/api/types';
import { inAppHref } from '@/lib/nav';
import { useRemoteStore } from '@/store/remote';
import { makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { IconButton } from './IconButton';

// A message from the team (admin -> Banners), e.g. "Graz Night Walk this Friday".
export function AnnouncementBanner({ announcement, index = 0 }: { announcement: Announcement; index?: number }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const dismiss = useRemoteStore((s) => s.dismiss);
  const a = announcement;
  const dark = a.style === 'event' || a.style === 'celebration';
  const fg = dark ? colors.onDeep : colors.text;
  const Icon =
    a.style === 'warning' ? BadgeExclamationPoint : a.style === 'celebration' ? PartyPopper : a.style === 'event' ? Megaphone : Info;

  function onCta() {
    if (!a.cta_url) return;
    if (/^https?:\/\//.test(a.cta_url)) WebBrowser.openBrowserAsync(a.cta_url).catch(() => {});
    else router.navigate(inAppHref(a.cta_url));
  }

  return (
    <Card index={index} dark={dark} style={a.style === 'warning' ? styles.warning : undefined}>
      <View style={styles.row}>
        <Icon size={22} color={a.style === 'warning' ? colors.warm : fg} />
        <View style={styles.flex}>
          {a.title ? (
            <AppText variant="bodyStrong" style={{ color: fg }}>
              {a.title}
            </AppText>
          ) : null}
          {a.body ? (
            <AppText variant="body" style={{ color: dark ? colors.onDeepMuted : colors.muted }}>
              {a.body}
            </AppText>
          ) : null}
        </View>
        {a.dismissible ? (
          <IconButton
            icon={<X size={20} color={fg} />}
            onPress={() => dismiss(a.id)}
            accessibilityLabel={t('common.close')}
          />
        ) : null}
      </View>
      {a.cta_url && a.cta_label ? (
        <Button title={a.cta_label} variant={dark ? 'light' : 'secondary'} onPress={onCta} />
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xs },
  warning: { borderColor: colors.warm },
}));
