import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { layout, makeStyles, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { TextField } from './TextField';

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

type Mode = 'open' | 'remove' | 'complete'; // open the apps, save a list with fewer apps, or end "closed completely"
type Props = { mode: Mode; onClose: () => void; onToday?: () => void; onOff?: () => void; onRemove?: () => void; onEnd?: () => void };

const titles = { open: 'lock.offTitle', remove: 'lock.removeTitle', complete: 'lock.complete.endTitle' } as const;
const texts = { open: 'lock.offText', remove: 'lock.removeText', complete: 'lock.complete.endText' } as const;

// Opening the lock takes a sentence, typed by hand. Pasting does not work.
export function LockSheet({ visible, ...props }: Props & { visible: boolean }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} title={t(titles[props.mode])} onClose={props.onClose}>
      {visible ? <Typing {...props} /> : null}
    </Sheet>
  );
}

function Typing({ mode, onClose, onToday, onOff, onRemove, onEnd }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const sentence = t('lock.sentence');
  const right = plain(text) === plain(sentence);
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText variant="body">{t(texts[mode])}</AppText>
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
        <AppText variant="secondary">{t('lock.typeHint')}</AppText>
        {/* The buttons scroll along, so on small phones the field is never behind them. */}
        <View style={styles.footer}>
          {onToday ? <Button title={t('lock.today')} disabled={!right} onPress={onToday} /> : null}
          {onOff ? <Button title={t('lock.offConfirm')} variant="danger" disabled={!right} onPress={onOff} /> : null}
          {onRemove ? <Button title={t('lock.removeConfirm')} variant="danger" disabled={!right} onPress={onRemove} /> : null}
          {onEnd ? <Button title={t('lock.complete.end')} disabled={!right} onPress={onEnd} /> : null}
          <Button title={t(mode !== 'remove' ? 'lock.keep' : 'lock.removeKeep')} variant="ghost" onPress={onClose} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles(() => ({
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.screenPadding, gap: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.md },
  footer: { gap: spacing.xs },
}));
