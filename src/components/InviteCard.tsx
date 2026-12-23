import { Copy, Gift, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useInviteInfo } from '@/hooks/queries';
import { copyToClipboard, shareInvite } from '@/lib/share';
import { useFlag } from '@/store/remote';
import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { IconButton } from './IconButton';
import { ErrorView, LoadingView } from './StateViews';

// Shows the personal code and a share button.
export function InviteCard({ index = 0, compact = false }: { index?: number; compact?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const enabled = useFlag('invites');
  const invite = useInviteInfo();
  const [copied, setCopied] = useState(false);

  if (!enabled) return null;
  if (invite.isError && !invite.data) return <ErrorView error={invite.error} onRetry={() => invite.refetch()} />;
  if (!invite.data) return <LoadingView />;
  const i = invite.data;

  async function onCopy() {
    await copyToClipboard(i.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Card index={index} dark>
      <View style={styles.row}>
        <Gift size={22} color={colors.onDeep} />
        <AppText variant="bodyStrong" style={styles.light}>
          {t('invite.cardTitle')}
        </AppText>
      </View>
      {!compact ? (
        <AppText variant="body" style={styles.soft}>
          {t('invite.cardText')}
        </AppText>
      ) : null}
      <View style={styles.codeRow}>
        <View style={styles.codeBox} accessible accessibilityLabel={t('invite.codeA11y', { code: i.code.split('').join(' ') })}>
          <AppText style={styles.code}>{i.code}</AppText>
        </View>
        <IconButton
          icon={<Copy size={22} color={colors.onDeep} />}
          onPress={onCopy}
          accessibilityLabel={copied ? t('invite.copied') : t('invite.copy')}
        />
      </View>
      {copied ? (
        <AppText variant="label" style={styles.soft} accessibilityLiveRegion="polite">
          {t('invite.copied')}
        </AppText>
      ) : null}
      <Button
        title={t('invite.share')}
        variant="light"
        icon={<Share2 size={18} color={colors.accentDeep} />}
        onPress={() => shareInvite(i).catch(() => {})}
      />
      {i.invited > 0 ? (
        <AppText variant="label" style={styles.soft}>
          {t('invite.stats', { count: i.invited })}
        </AppText>
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  light: { color: colors.onDeep },
  soft: { color: colors.onDeepMuted },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  codeBox: {
    flex: 1,
    borderRadius: radius.button,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.onDeepMuted,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  code: {
    fontFamily: fonts.headingBold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: 4,
    color: colors.onDeep,
  },
}));
