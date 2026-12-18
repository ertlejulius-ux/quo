import { Zap } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { ActiveBoost } from '@/api/types';
import { formatDate, formatNumber } from '@/i18n/format';
import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

// "Double XP weekend": shown when the team started an XP boost.
export function BoostBanner({ boost }: { boost: ActiveBoost }) {
  const { t } = useTranslation();
  const multiplier = formatNumber(boost.multiplier, { maximumFractionDigits: 1 });
  const until = formatDate(new Date(boost.ends_at), { weekday: 'long', hour: '2-digit', minute: '2-digit' });
  return (
    <View style={styles.box} accessible accessibilityRole="text">
      <Zap size={20} color={colors.paper} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong" style={styles.text}>
          {boost.name || t('boost.title', { multiplier })}
        </AppText>
        <AppText variant="label" style={styles.soft}>
          {boost.tier
            ? t('boost.textTier', { multiplier, tier: t(`tiers.${boost.tier}`), until })
            : t('boost.text', { multiplier, until })}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.olive,
    borderRadius: radius.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  flex: { flex: 1, gap: 2 },
  text: { color: colors.paper },
  soft: { color: colors.clayLight },
});
