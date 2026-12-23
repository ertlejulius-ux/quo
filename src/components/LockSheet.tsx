import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { layout, makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { TextField } from './TextField';

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Switching the lock off takes a sentence, typed by hand. Pasting does not work.
export function LockSheet({ visible, onClose, onUnlock }: { visible: boolean; onClose: () => void; onUnlock: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} title={t('lock.offTitle')} onClose={onClose}>
      {visible ? <Typing onUnlock={onUnlock} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Typing({ onUnlock, onClose }: { onUnlock: () => void; onClose: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const sentence = t('lock.sentence');
  const right = plain(text) === plain(sentence);
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText variant="body">{t('lock.offText')}</AppText>
        <AppText variant="heading" selectable={false}>{sentence}</AppText>
        <TextField
          label={t('lock.field')}
          value={text}
          // Letter by letter: anything longer in one go was pasted or suggested.
          onChangeText={(next) => { if (next.length - text.length <= 2) setText(next); }}
          autoFocus
          multiline
          contextMenuHidden
          autoCorrect={false}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="sentences"
        />
      </ScrollView>
      <View style={styles.footer}>
        <Button title={t('lock.offConfirm')} variant="danger" disabled={!right} onPress={onUnlock} />
        <Button title={t('lock.keep')} variant="ghost" onPress={onClose} />
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(() => ({
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.screenPadding, gap: spacing.xl, paddingTop: spacing.sm },
  footer: { paddingHorizontal: layout.screenPadding, paddingVertical: spacing.md, gap: spacing.xs },
}));
