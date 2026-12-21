import { ChevronRight, Swords } from 'lucide-react-native';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import type { Duel } from '@/api/types';
import { formatDate, formatNumber } from '@/i18n/format';
import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

type Props = {
  duel: Duel | null;
  myName: string;
  myAvatarPath?: string | null;
  onChallenge: () => void;
  onRespond: (accept: boolean) => void;
  busy?: boolean;
};

function weekEnd(weekStart: string) {
  return new Date(new Date(`${weekStart}T12:00:00Z`).getTime() + 6 * 24 * 60 * 60 * 1000);
}

// This week's 1-on-1 XP duel. With a duel: one deep surface, names and XP on one baseline.
// Without one: just a quiet row, no panel.
export function DuelCard({ duel, myName, onChallenge, onRespond, busy }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();

  if (!duel) {
    return (
      <Pressable
        onPress={onChallenge}
        accessibilityRole="button"
        accessibilityLabel={t('duel.challenge')}
        style={({ pressed }) => [styles.quietRow, pressed && styles.pressed]}
      >
        <Swords size={20} color={colors.text} strokeWidth={1.8} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{t('duel.challenge')}</AppText>
          <AppText variant="secondary">{t('duel.emptyShort')}</AppText>
        </View>
        <ChevronRight size={20} color={colors.muted} />
      </Pressable>
    );
  }

  const total = Math.max(duel.my_xp + duel.opponent_xp, 1);
  const myShare = duel.my_xp / total;
  const leading = duel.my_xp > duel.opponent_xp ? 'me' : duel.my_xp < duel.opponent_xp ? 'them' : 'tie';

  let statusText: string;
  if (duel.status === 'pending') {
    statusText = duel.i_am_challenger
      ? t('duel.waiting', { name: duel.opponent_display_name })
      : t('duel.invited', { name: duel.opponent_display_name });
  } else if (duel.finished) {
    statusText =
      leading === 'me' ? t('duel.won') : leading === 'them' ? t('duel.lost') : t('duel.draw');
  } else if (leading === 'tie') {
    statusText = t('duel.tied', { date: formatDate(weekEnd(duel.week_start), { weekday: 'long' }) });
  } else {
    statusText = t('duel.until', { date: formatDate(weekEnd(duel.week_start), { weekday: 'long' }) });
  }

  return (
    <View style={styles.deep}>
      <View style={styles.titleRow}>
        <Swords size={18} color={colors.onDeep} strokeWidth={1.8} />
        <AppText variant="bodyStrong" style={styles.light}>
          {t('duel.title')}
        </AppText>
      </View>

      <View style={styles.scoreRow}>
        <View style={styles.side}>
          <AppText variant="label" style={styles.soft} numberOfLines={1}>
            {myName || t('feed.you')}
          </AppText>
          <AppText style={styles.score}>{formatNumber(duel.my_xp)}</AppText>
        </View>
        <View style={[styles.side, styles.sideEnd]}>
          <AppText variant="label" style={styles.soft} numberOfLines={1}>
            {duel.opponent_display_name}
          </AppText>
          <AppText style={styles.score}>{formatNumber(duel.opponent_xp)}</AppText>
        </View>
      </View>

      <View
        style={styles.track}
        accessible
        accessibilityLabel={t('duel.scoreA11y', {
          me: duel.my_xp,
          them: duel.opponent_xp,
          name: duel.opponent_display_name,
        })}
      >
        <View style={[styles.fillMe, { flex: myShare }]} />
        <View style={[styles.fillThem, { flex: 1 - myShare }]} />
      </View>

      <AppText variant="secondary" style={styles.soft}>
        {statusText}
      </AppText>

      {duel.status === 'pending' && !duel.i_am_challenger ? (
        <View style={styles.buttons}>
          <Button title={t('duel.accept')} variant="light" onPress={() => onRespond(true)} loading={busy} style={styles.flex} />
          <Button title={t('duel.decline')} variant="ghostLight" onPress={() => onRespond(false)} disabled={busy} style={styles.flex} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  quietRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.sm,
  },
  pressed: { opacity: 0.6 },
  deep: {
    backgroundColor: colors.accentDeep,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  light: { color: colors.onDeep },
  soft: { color: colors.onDeepMuted },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: spacing.lg,
  },
  side: {
    flex: 1,
  },
  sideEnd: {
    alignItems: 'flex-end',
  },
  score: {
    fontFamily: fonts.headingBold,
    fontSize: 28,
    lineHeight: 34,
    color: colors.onDeep,
    fontVariant: ['tabular-nums'],
  },
  track: {
    flexDirection: 'row',
    height: 6,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: colors.accentDeep,
    borderWidth: 1,
    borderColor: colors.onDeepMuted,
  },
  fillMe: { backgroundColor: colors.onDeep },
  fillThem: { backgroundColor: colors.warm },
  buttons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
}));
