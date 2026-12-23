import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { dropVisit, retryVisit, useOutbox } from '@/store/outbox';
import { useUserId } from '@/store/session';
import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

// Only when something is wrong: photos that wait for internet, or that the server did not take.
export function OutboxNote() {
  const styles = useStyles();
  const { t } = useTranslation();
  const user = useUserId();
  const mine = useOutbox((s) => s.waiting).filter((w) => w.userId === user);
  const failed = mine.find((w) => w.failed);
  const stuck = mine.filter((w) => !w.failed && !w.sent && w.tries > 0).length;

  if (failed) {
    const reason = failed.failed ? t(`errors.${failed.failed}`) : t('errors.generic');
    return (
      <View style={styles.box}>
        <AppText variant="bodyStrong">{t('outbox.failed', { quest: failed.title })}</AppText>
        <AppText variant="secondary">{reason}</AppText>
        <View style={styles.row}>
          <Button title={t('outbox.drop')} variant="ghost" style={styles.flex}
            onPress={() => Alert.alert(t('outbox.dropAsk'), t('outbox.dropText'), [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('outbox.drop'), style: 'destructive', onPress: () => dropVisit(failed.id) },
            ])} />
          <Button title={t('common.retry')} variant="secondary" style={styles.flex} onPress={() => retryVisit(failed.id)} />
        </View>
      </View>
    );
  }
  return stuck ? <AppText variant="secondary" accessibilityLiveRegion="polite">{t('outbox.later')}</AppText> : null;
}

const useStyles = makeStyles((colors) => ({
  box: { gap: spacing.xs, padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.surface },
  row: { flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.sm },
  flex: { flex: 1 },
}));
