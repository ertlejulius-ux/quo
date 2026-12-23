import { ChevronLeft, Lock, LockOpen, MapPin, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { HomeSetup } from '@/components/HomeSetup';
import { IconButton } from '@/components/IconButton';
import { ProgressBar } from '@/components/ProgressBar';
import { TimeWheel } from '@/components/TimeWheel';
import { useRules, useSaveRules } from '@/hooks/choices';
import { useAppPicker } from '@/hooks/useAppPicker';
import { dropDraft, total } from '@/lib/lock/phone';
import { goBack } from '@/lib/nav';
import { lockSupported, saveChosenApps, turnLockOn } from '@/store/lock';
import { layout, makeStyles, spacing, useColors } from '@/theme';

type Step = 'home' | 'lock' | 'time';
const steps: Step[] = lockSupported ? ['home', 'lock', 'time'] : ['home'];

// Right after the guide: where someone lives, which apps stay closed and for how long a quest
// opens them. Each page can be left out and found again under "your rules".
export default function SetupScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const [at, setAt] = useState(0);
  const step = steps[at];
  const next = () => (at + 1 < steps.length ? setAt(at + 1) : goBack());

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        {at > 0 ? <IconButton icon={<ChevronLeft size={26} color={colors.text} />} onPress={() => setAt(at - 1)} accessibilityLabel={t('common.back')} />
          : <IconButton icon={<X size={24} color={colors.text} />} onPress={goBack} accessibilityLabel={t('common.close')} />}
        {steps.length > 1 ? (
          <View style={styles.progress}>
            <ProgressBar value={(at + 1) / steps.length} height={4} accessibilityLabel={t('onboarding.stepOf', { step: at + 1, total: steps.length })} />
          </View>
        ) : null}
      </View>
      {step === 'home' ? <HomeSetup onDone={next} onLater={next} /> : null}
      {step === 'lock' ? <LockStep onYes={next} onNo={goBack} /> : null}
      {step === 'time' ? <TimeStep onDone={next} /> : null}
    </SafeAreaView>
  );
}

// "No" is one tap, just like "yes".
function LockStep({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const save = useSaveRules().mutate;
  const { pick, picker, asking } = useAppPicker(({ count }) => {
    if (!total(count)) return dropDraft(); // nothing ticked: stay here
    void saveChosenApps().then(turnLockOn).then(() => {
      save({ lock_wanted: true });
      onYes();
    }, () => Alert.alert(t('lock.failed')));
  });
  const rows = [
    { icon: Lock, text: t('onboarding.lock.closed') },
    { icon: MapPin, text: t('onboarding.lock.out') },
    { icon: LockOpen, text: t('onboarding.lock.open') },
  ];
  return (
    <Page title={t('onboarding.lock.title')} text={t('onboarding.lock.subtitle')} footer={
      <>
        <Button title={t('onboarding.lock.yes')} onPress={() => void pick()} loading={asking} />
        <Button title={t('onboarding.lock.no')} variant="secondary" onPress={onNo} disabled={asking} />
      </>
    }>
      {rows.map(({ icon: Icon, text }) => (
        <View key={text} style={styles.row}>
          <View style={styles.icon}><Icon size={22} color={colors.accent} /></View>
          <AppText variant="body" style={styles.flex}>{text}</AppText>
        </View>
      ))}
      {picker}
    </Page>
  );
}

function TimeStep({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const rules = useRules().data;
  const save = useSaveRules().mutate;
  return (
    <Page title={t('onboarding.time.title')} text={t('onboarding.time.subtitle')} footer={<Button title={t('common.done')} onPress={onDone} />}>
      {rules ? <TimeWheel value={rules.minutes} onChange={(minutes) => save({ minutes })} /> : null}
    </Page>
  );
}

function Page({ title, text, children, footer }: { title: string; text: string; children: React.ReactNode; footer: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.page}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <View style={styles.titles}>
          <AppText variant="title" accessibilityRole="header">{title}</AppText>
          <AppText variant="body">{text}</AppText>
        </View>
        <View style={styles.body}>{children}</View>
      </ScrollView>
      <View style={styles.footer}>{footer}</View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  progress: { flex: 1, paddingRight: spacing.md },
  page: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  content: { flexGrow: 1, paddingHorizontal: layout.screenPadding, paddingTop: spacing.sm, gap: spacing.xl },
  titles: { gap: spacing.sm },
  body: { flex: 1, justifyContent: 'center', gap: spacing.xl },
  row: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  footer: { paddingHorizontal: layout.screenPadding, paddingVertical: spacing.md, gap: spacing.sm },
}));
