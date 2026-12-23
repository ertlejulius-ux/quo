import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MapPin } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { feedHours } from '@/api/places';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { cardColors, posterText } from '@/lib/tierColors';
import { lockSupported } from '@/store/lock';
import { layout, makeStyles, radius, spacing } from '@/theme';

// Real quests, so it is clear before signing up what this is about.
const examples = [
  { id: 'graz', color: cardColors.own },
  { id: 'vienna', color: cardColors.friends },
  { id: 'anywhere', color: cardColors.brave },
] as const;

export default function WelcomeScreen() {
  const styles = useStyles();
  const { t } = useTranslation();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.content} alwaysBounceVertical={false}>
        <Logo size={44} />
        <View style={styles.cards}>
          {examples.map(({ id, color }) => (
            <View key={id} accessible style={[styles.card, { backgroundColor: color }]}>
              <AppText variant="heading" style={{ color: posterText.strong }}>{t(`welcome.examples.${id}`)}</AppText>
              <View style={styles.place}>
                <MapPin size={14} color={posterText.soft} />
                <AppText variant="secondary" style={styles.placeText}>{t(`welcome.where.${id}`)}</AppText>
              </View>
            </View>
          ))}
        </View>
        <View style={styles.texts}>
          <AppText variant="display" accessibilityRole="header">{t('welcome.headline')}</AppText>
          <AppText variant="body">{t('welcome.text', { hours: feedHours() })}{lockSupported ? ` ${t('welcome.lock')}` : ''}</AppText>
        </View>
      </ScrollView>
      <Button title={t('welcome.start')} onPress={() => router.push('/sign-in')} style={styles.button} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: layout.screenPadding },
  content: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.xl },
  cards: { flex: 1, justifyContent: 'center', gap: spacing.sm },
  card: { flexGrow: 1, maxHeight: 130, minHeight: 84, justifyContent: 'space-between', gap: spacing.sm, padding: spacing.xl, borderRadius: radius.card },
  place: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  placeText: { color: posterText.soft, flexShrink: 1 },
  texts: { gap: spacing.md },
  button: { width: '100%', maxWidth: 480, alignSelf: 'center', marginBottom: spacing.lg },
}));
