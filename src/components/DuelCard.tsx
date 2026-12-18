import { Swords } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Duel } from '@/api/types';
import { formatDate, formatNumber } from '@/i18n/format';
import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Card } from './Card';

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

// Dark olive card: this week's 1-on-1 XP duel.
export function DuelCard({ duel, myName, myAvatarPath, onChallenge, onRespond, busy }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();

  if (!duel) {
    return (
      <Card dark>
        <View style={styles.titleRow}>
          <Swords size={20} color={colors.onDeep} />
          <AppText variant="heading" style={styles.light}>
            {t('duel.title')}
          </AppText>
        </View>
        <AppText variant="body" style={styles.soft}>
          {t('duel.empty')}
        </AppText>
        <Button title={t('duel.challenge')} variant="light" onPress={onChallenge} />
      </Card>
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
  } else {
    statusText = t('duel.until', { date: formatDate(weekEnd(duel.week_start), { weekday: 'long' }) });
  }

  return (
    <Card dark>
      <View style={styles.titleRow}>
        <Swords size={20} color={colors.onDeep} />
        <AppText variant="heading" style={styles.light}>
          {t('duel.title')}
        </AppText>
      </View>

      <View style={styles.players}>
        <View style={styles.player}>
          <Avatar name={myName} path={myAvatarPath} size={44} />
          <AppText variant="label" style={styles.soft}>
            {t('feed.you')}
          </AppText>
          <AppText style={styles.score}>{formatNumber(duel.my_xp)}</AppText>
        </View>
        <AppText variant="bodyStrong" style={styles.soft}>
          {t('duel.vs')}
        </AppText>
        <View style={styles.player}>
          <Avatar name={duel.opponent_display_name} path={duel.opponent_avatar_path} size={44} />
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
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  light: { color: colors.onDeep },
  soft: { color: colors.onDeepMuted },
  players: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  player: {
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  score: {
    fontFamily: fonts.headingBold,
    fontSize: 28,
    lineHeight: 34,
    color: colors.onDeep,
  },
  track: {
    flexDirection: 'row',
    height: 8,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: 'rgba(244,238,228,0.2)',
  },
  fillMe: { backgroundColor: colors.onDeep },
  fillThem: { backgroundColor: colors.warm },
  buttons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
}));
