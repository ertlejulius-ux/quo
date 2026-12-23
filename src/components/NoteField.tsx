import { TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { NOTE_LENGTH } from '@/lib/visit';
import { fonts, makeStyles, useColors } from '@/theme';

import { AppText } from './AppText';

// A line under the photos, if someone wants to. No box around it: the pale question is the hint.
export function NoteField({ value, onChange, question, disabled }: { value: string; onChange: (text: string) => void; question: string; disabled?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View>
      <TextInput
        accessibilityLabel={t('note.label')}
        accessibilityHint={question}
        placeholder={question}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\s*\n\s*/g, ' '))}
        maxLength={NOTE_LENGTH}
        maxFontSizeMultiplier={2}
        editable={!disabled}
        multiline
        scrollEnabled={false}
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        style={styles.input}
      />
      {value.length > NOTE_LENGTH - 30 ? <AppText variant="label" style={styles.left}>{t('note.left', { count: NOTE_LENGTH - value.length })}</AppText> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  input: { minHeight: 44, paddingTop: 12, paddingBottom: 12, textAlign: 'center', fontFamily: fonts.body, fontSize: 15, lineHeight: 20, color: colors.text },
  left: { textAlign: 'center', color: colors.muted },
}));
