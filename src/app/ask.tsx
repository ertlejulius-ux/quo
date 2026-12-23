import { useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import type { Interest } from '@/api/choices';
import { Button } from '@/components/Button';
import { HoursStep } from '@/components/HoursStep';
import { IconButton } from '@/components/IconButton';
import { InterestPills } from '@/components/InterestPills';
import { StepPage } from '@/components/StepPage';
import { useRules, useSaveRules } from '@/hooks/choices';
import { goBack } from '@/lib/nav';
import type { Question } from '@/lib/questions';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { makeStyles, spacing, useColors } from '@/theme';

// Short questions for people who had the app before they existed. Each one can wait.
export default function AskScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { about } = useLocalSearchParams<{ about?: string }>();
  const [questions] = useState(() => (about ?? 'interests').split(',').filter((q): q is Question => q === 'hours' || q === 'interests'));
  const [at, setAt] = useState(0);
  const userId = useUserId();
  const setAsked = useSettingsStore((s) => s.setAsked);
  const next = () => (at + 1 < questions.length ? setAt(at + 1) : goBack());

  // Closing counts as an answer for everything that was still to come.
  function close() {
    const rest = questions.slice(at);
    const before = userId ? (useSettingsStore.getState().asked[userId]?.interests ?? 0) : 0;
    if (userId) setAsked(userId, { ...(rest.includes('hours') ? { hours: true } : {}), ...(rest.includes('interests') ? { interests: before + 1 } : {}) });
    goBack();
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <IconButton icon={<X size={24} color={colors.text} />} onPress={close} accessibilityLabel={t('common.close')} />
      </View>
      {questions[at] === 'hours' ? <HoursStep onDone={next} /> : <InterestsStep onDone={next} onLater={close} />}
    </SafeAreaView>
  );
}

function InterestsStep({ onDone, onLater }: { onDone: () => void; onLater: () => void }) {
  const { t } = useTranslation();
  const saved = useRules().data?.interests ?? [];
  const [chosen, setChosen] = useState<Interest[]>(saved);
  const save = useSaveRules();
  return (
    <StepPage title={t('onboarding.interests.title')} text={t('onboarding.interests.subtitle')} footer={
      <>
        <Button title={t('common.save')} disabled={!chosen.length} loading={save.isPending}
          onPress={() => save.mutate({ interests: chosen }, { onSuccess: onDone })} />
        <Button title={t('home.later')} variant="secondary" onPress={onLater} />
      </>
    }>
      <InterestPills value={chosen} onChange={setChosen} />
    </StepPage>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', paddingHorizontal: spacing.sm },
}));
