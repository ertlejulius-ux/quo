import { Switch, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { makeStyles, radius, spacing, useColors } from '@/theme';

import { CityPicker } from '../CityPicker';
import { AppText } from '../AppText';
import { TextField } from '../TextField';
import { type Draft, type Field, LANGS } from './form';

type Props = {
  fields: Field[];
  draft: Draft;
  onChange: (draft: Draft) => void;
  readOnlyKeys?: string[];
};

export function AdminForm({ fields, draft, onChange, readOnlyKeys = [] }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const set = (key: string, value: unknown) => onChange({ ...draft, [key]: value });

  return (
    <View style={styles.form}>
      {fields.map((f) => {
        const readOnly = readOnlyKeys.includes(f.key);
        switch (f.type) {
          case 'switch':
            return (
              <View key={f.key} style={styles.switchRow}>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{f.label}</AppText>
                  {f.hint ? <AppText variant="secondary">{f.hint}</AppText> : null}
                </View>
                <Switch
                  value={!!draft[f.key]}
                  onValueChange={(v) => set(f.key, v)}
                  trackColor={{ true: colors.accent, false: colors.line }}
                  thumbColor={colors.surface}
                  accessibilityLabel={f.label}
                />
              </View>
            );
          case 'localized': {
            const value = (draft[f.key] ?? {}) as Record<string, string>;
            return (
              <View key={f.key} style={styles.group}>
                <AppText variant="bodyStrong">{f.label}</AppText>
                {f.hint ? <AppText variant="secondary">{f.hint}</AppText> : null}
                {LANGS.map((lang) => (
                  <TextField
                    key={lang}
                    label={t(`admin.form.lang.${lang}`)}
                    value={value[lang] ?? ''}
                    onChangeText={(v) => set(f.key, { ...value, [lang]: v })}
                    multiline={f.multiline}
                    style={f.multiline ? styles.multiline : undefined}
                  />
                ))}
              </View>
            );
          }
          case 'select': {
            if (f.key === 'city_id') return (
              <View key={f.key} style={styles.group}>
                <AppText variant="bodyStrong">{f.label}</AppText>
                <CityPicker value={String(draft[f.key] ?? '')} disabled={readOnly}
                  clearable={f.allowEmpty} onChange={id => set(f.key, id)} />
              </View>
            );
            const options = f.allowEmpty ? [{ value: '', label: t('admin.form.none') }, ...f.options] : f.options;
            return (
              <View key={f.key} style={styles.group}>
                <AppText variant="bodyStrong">{f.label}</AppText>
                {f.hint ? <AppText variant="secondary">{f.hint}</AppText> : null}
                <View style={styles.chips} accessibilityRole="radiogroup">
                  {options.map((o) => {
                    const selected = String(draft[f.key] ?? '') === o.value;
                    return (
                      <Pressable
                        key={o.value || 'none'}
                        onPress={() => !readOnly && set(f.key, o.value)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected, disabled: readOnly }}
                        style={[styles.chip, selected && styles.chipOn]}
                      >
                        <AppText variant="label" style={selected ? styles.chipTextOn : undefined}>
                          {o.label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          }
          default: {
            const multiline = f.type === 'multiline' || f.type === 'json';
            const hint =
              f.hint ??
              (f.type === 'datetime'
                ? t('admin.form.datetimeHint')
                : f.type === 'date'
                  ? t('admin.form.dateHint')
                  : f.type === 'list'
                    ? t('admin.form.listHint')
                    : undefined);
            return (
              <TextField
                key={f.key}
                label={f.label}
                hint={hint}
                value={String(draft[f.key] ?? '')}
                onChangeText={(v) => set(f.key, v)}
                editable={!readOnly}
                multiline={multiline}
                autoCapitalize={f.type === 'text' || f.type === 'multiline' ? 'sentences' : 'none'}
                autoCorrect={f.type === 'text' || f.type === 'multiline'}
                keyboardType={
                  f.type === 'number' ? 'numbers-and-punctuation' : f.type === 'url' ? 'url' : 'default'
                }
                style={[multiline ? styles.multiline : undefined, f.type === 'json' ? styles.mono : undefined]}
              />
            );
          }
        }
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  form: { gap: spacing.lg },
  group: { gap: spacing.sm },
  flex: { flex: 1, gap: 2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  mono: { fontFamily: 'Courier', fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.text, borderColor: colors.text },
  chipTextOn: { color: colors.bg },
}));
