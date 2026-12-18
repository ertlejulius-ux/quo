import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { fetchTranslations, setTranslation, type TranslationRow } from '@/api/admin';
import { AppText } from '@/components/AppText';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { EditorModal } from '@/components/admin/EditorModal';
import type { Field } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh } from '@/components/admin/useAdmin';
import { resources } from '@/i18n';

type Editing = { language: string; key: string; value: string; original: string } | null;

// Flatten {"today": {"title": "Heute"}} to [["today.title", "Heute"]].
function flatten(obj: unknown, prefix = ''): [string, string][] {
  if (typeof obj === 'string') return [[prefix, obj]];
  if (!obj || typeof obj !== 'object') return [];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => flatten(v, prefix ? `${prefix}.${k}` : k));
}

// Change any text of the app without a release. Leave the field empty to
// go back to the original text.
export default function AdminTextsScreen() {
  const { t } = useTranslation();
  const overrides = useAdminQuery(['texts'], fetchTranslations);
  const refresh = useAdminRefresh();
  const [language, setLanguage] = useState<'de' | 'en'>('de');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Editing>(null);

  const all = useMemo(() => flatten(resources[language].translation), [language]);
  const map = useMemo(() => {
    const m = new Map<string, TranslationRow>();
    for (const row of overrides.data ?? []) if (row.language === language) m.set(row.key, row);
    return m;
  }, [overrides.data, language]);

  const q = query.trim().toLowerCase();
  const shown = q
    ? all.filter(([k, v]) => k.toLowerCase().includes(q) || v.toLowerCase().includes(q) || map.get(k)?.value.toLowerCase().includes(q)).slice(0, 60)
    : all.filter(([k]) => map.has(k));

  const fields: Field[] = [
    { key: 'value', label: t('admin.texts.newText'), type: 'multiline', hint: t('admin.texts.hint') },
  ];

  return (
    <AdminScreen title={t('admin.menu.texts')} refreshing={overrides.isRefetching} onRefresh={() => overrides.refetch()}>
      <AppText variant="secondary">{t('admin.texts.intro')}</AppText>
      <AdminRow
        title={t('admin.texts.language', { lang: language.toUpperCase() })}
        subtitle={t('admin.texts.switchLanguage')}
        onPress={() => setLanguage(language === 'de' ? 'en' : 'de')}
      />
      <TextField label={t('admin.texts.search')} value={query} onChangeText={setQuery} autoCapitalize="none" />
      {!q ? <AppText variant="label">{t('admin.texts.changedOnly', { count: map.size })}</AppText> : null}
      {overrides.isPending ? (
        <LoadingView />
      ) : overrides.isError ? (
        <ErrorView error={overrides.error} onRetry={() => overrides.refetch()} />
      ) : (
        shown.map(([key, original]) => {
          const override = map.get(key);
          return (
            <AdminRow
              key={key}
              title={override?.value ?? original}
              subtitle={override ? t('admin.texts.original', { text: original }) : null}
              meta={key}
              onPress={() => setEditing({ language, key, value: override?.value ?? '', original })}
            />
          );
        })
      )}
      <EditorModal
        visible={!!editing}
        title={editing?.key ?? ''}
        note={editing ? t('admin.texts.original', { text: editing.original }) : undefined}
        fields={fields}
        initial={editing ? { value: editing.value } : null}
        onSave={(p) => setTranslation(editing!.language, editing!.key, (p.value as string | null) ?? '').then(refresh)}
        onDelete={editing && map.has(editing.key) ? () => setTranslation(editing.language, editing.key, '').then(refresh) : undefined}
        onClose={() => setEditing(null)}
      />
    </AdminScreen>
  );
}
