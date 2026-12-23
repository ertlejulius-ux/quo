import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ModalHeader } from '@/components/ModalHeader';
import { TextField } from '@/components/TextField';
import { useChoices } from '@/hooks/choices';
import { useHome } from '@/lib/home';
import { OWN_LENGTH, OWN_QUEST } from '@/lib/visit';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { layout, makeStyles, spacing } from '@/theme';

// Nothing fits today, not even after the last roll: people write down what they do instead.
export default function NewQuestScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { meters } = useHome();
  const user = useUserId();
  const day = useChoices().data?.date;
  const [title, setTitle] = useState(() => {
    const own = user ? useSettingsStore.getState().ownQuest[user] : undefined;
    return own && own.day === day ? own.title : '';
  });
  const text = title.trim().replace(/\s+/g, ' ');
  const ready = text.length > 1 && !!user && !!day;

  function onStart() {
    if (!ready) return;
    useSettingsStore.getState().setOwnQuest(user, { day, title: text });
    router.replace({ pathname: '/quest/[id]', params: { id: OWN_QUEST } });
  }

  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ModalHeader title={t('own.button')} />
        <TextField label={t('own.label')} placeholder={t('own.placeholder')} value={title} onChangeText={setTitle} maxLength={OWN_LENGTH}
          autoFocus autoCapitalize="sentences" returnKeyType="go" onSubmitEditing={onStart} />
        <AppText variant="secondary">{t('own.rule', { meters })}</AppText>
        <Button title={t('choice.start')} onPress={onStart} disabled={!ready} />
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xl, gap: spacing.lg },
}));
