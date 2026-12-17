import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Flame, Swords } from 'lucide-react-native';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import type { CompletionResult, StatName } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { CountUp } from '@/components/CountUp';
import { colors, fonts, layout, motion, radius, spacing } from '@/theme';

const STATS: StatName[] = ['courage', 'curiosity', 'social', 'explorer'];

export default function SuccessScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ result: string }>();
  const result = JSON.parse(params.result ?? '{}') as CompletionResult;

  // Short "you did it" vibration.
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, []);

  const gains = STATS.filter((s) => (result.stat_gains?.[s] ?? 0) > 0);
  const close = () => router.dismissTo('/');

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View entering={motion.pop} style={styles.checkCircle}>
          <Check size={56} color={colors.paper} strokeWidth={2.5} />
        </Animated.View>

        <AppText variant="title" accessibilityRole="header" style={styles.center}>
          {t('success.title')}
        </AppText>

        <CountUp
          value={result.xp_awarded ?? 0}
          prefix="+"
          suffix=" XP"
          variant="display"
          style={styles.xp}
        />

        {result.level_up ? (
          <Chip label={t('success.levelUp', { level: result.level })} tone="olive" />
        ) : null}

        <Card index={1} style={styles.card}>
          <View style={styles.row}>
            <Flame size={24} color={colors.terracotta} />
            <CountUp
              value={result.streak ?? 0}
              from={Math.max(0, (result.streak ?? 0) - 1)}
              variant="title"
              style={styles.number}
            />
            <AppText variant="bodyStrong">{t('success.streakDays', { count: result.streak ?? 0 })}</AppText>
          </View>
          {result.location_verified ? (
            <AppText variant="secondary">{t('success.locationVerified')}</AppText>
          ) : null}
        </Card>

        {gains.length > 0 ? (
          <Card index={2} style={styles.card}>
            <AppText variant="heading">{t('success.statsTitle')}</AppText>
            <View style={styles.chips}>
              {gains.map((s) => (
                <Chip key={s} label={`${t(`stats.${s}`)} +${result.stat_gains[s]}`} tone="clay" />
              ))}
            </View>
          </Card>
        ) : null}

        <Card index={3} dark style={styles.card}>
          <View style={styles.row}>
            <Swords size={22} color={colors.sand} />
            <AppText variant="bodyStrong" style={styles.light}>
              {t('success.duelTitle')}
            </AppText>
          </View>
          <AppText variant="body" style={styles.lightSoft}>
            {t('success.duelText')}
          </AppText>
          <Button
            title={t('success.duelButton')}
            variant="light"
            onPress={() => {
              router.dismissTo('/');
              router.navigate('/friends');
            }}
          />
        </Card>
      </ScrollView>
      <View style={styles.footer}>
        <Button title={t('common.done')} onPress={close} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.sand,
  },
  content: {
    padding: layout.screenPadding,
    alignItems: 'center',
    gap: spacing.lg,
  },
  checkCircle: {
    marginTop: spacing.xxxl,
    width: 112,
    height: 112,
    borderRadius: radius.pill,
    backgroundColor: colors.olive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    textAlign: 'center',
  },
  xp: {
    color: colors.olive,
  },
  card: {
    alignSelf: 'stretch',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  number: {
    fontFamily: fonts.headingBold,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  light: {
    color: colors.sand,
  },
  lightSoft: {
    color: colors.clayLight,
  },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.lg,
  },
});
