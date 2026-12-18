import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { BadgeIcon } from '@/components/BadgeIcon';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ProgressBar } from '@/components/ProgressBar';
import { SubScreen } from '@/components/SubScreen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useAchievements } from '@/hooks/queries';
import { formatDate } from '@/i18n/format';
import { makeStyles, radius, spacing, useColors } from '@/theme';

export default function AchievementsScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const list = useAchievements();

  if (list.isPending) {
    return (
      <SubScreen title={t('achievements.title')}>
        <LoadingView />
      </SubScreen>
    );
  }
  if (list.isError) {
    return (
      <SubScreen title={t('achievements.title')}>
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      </SubScreen>
    );
  }

  const unlocked = list.data.filter((a) => a.unlocked_at);
  const locked = list.data
    .filter((a) => !a.unlocked_at)
    .sort((a, b) => b.progress / Math.max(1, b.threshold) - a.progress / Math.max(1, a.threshold));

  return (
    <SubScreen title={t('achievements.title')}>
      <AppText variant="secondary">
        {t('achievements.summary', { count: unlocked.length, total: list.data.length })}
      </AppText>
      {[...unlocked, ...locked].map((a, i) => {
        const done = !!a.unlocked_at;
        return (
          <Card key={a.id} index={Math.min(i, 6)}>
            <View style={styles.row}>
              <View style={[styles.circle, done ? styles.done : styles.open]}>
                <BadgeIcon name={a.icon} size={26} color={done ? colors.onAccent : colors.muted} />
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{a.title}</AppText>
                <AppText variant="secondary">{a.description}</AppText>
              </View>
              {a.reward_xp > 0 ? <Chip label={`+${a.reward_xp} XP`} tone={done ? 'olive' : 'outline'} /> : null}
            </View>
            {done ? (
              <AppText variant="label">
                {t('achievements.unlockedOn', { date: formatDate(new Date(a.unlocked_at!), { dateStyle: 'medium' }) })}
              </AppText>
            ) : (
              <View style={styles.progress}>
                <View style={styles.flex}>
                  <ProgressBar
                    value={a.progress / Math.max(1, a.threshold)}
                    accessibilityLabel={t('achievements.progressA11y', { progress: a.progress, target: a.threshold })}
                  />
                </View>
                <AppText variant="label">
                  {a.progress} / {a.threshold}
                </AppText>
              </View>
            )}
          </Card>
        );
      })}
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  circle: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  done: { backgroundColor: colors.accent, borderColor: colors.accent },
  open: { backgroundColor: colors.bg, borderColor: colors.line, borderStyle: 'dashed' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
}));
