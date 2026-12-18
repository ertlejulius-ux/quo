import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fetchBroadcasts, sendBroadcast } from '@/api/admin';
import type { CityId } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AdminForm } from '@/components/admin/AdminForm';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { type Draft, type Field, FormError, fromDraft, pickLang, toDraft } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh, useOptions } from '@/components/admin/useAdmin';
import { formatPostTime } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';

// A message to everybody (or one city): in the bell and as push
// (for users who allow "News").
export default function AdminBroadcastScreen() {
  const { t } = useTranslation();
  const history = useAdminQuery(['broadcasts'], fetchBroadcasts);
  const refresh = useAdminRefresh();
  const { cityOptions } = useOptions();
  const fields: Field[] = [
    { key: 'title', label: t('admin.ann.title'), type: 'localized', required: true },
    { key: 'body', label: t('admin.ann.body'), type: 'localized', multiline: true },
    { key: 'city_id', label: t('admin.city'), type: 'select', options: cityOptions, allowEmpty: true },
    { key: 'url', label: t('admin.ann.ctaUrl'), type: 'url', hint: t('admin.ann.ctaUrlHint') },
  ];
  const [draft, setDraft] = useState<Draft>(() => toDraft(fields, null));
  const [busy, setBusy] = useState(false);

  function onSend() {
    let p: Record<string, unknown>;
    try {
      p = fromDraft(fields, draft);
    } catch (e) {
      Alert.alert(e instanceof FormError ? e.message : errorMessage(e));
      return;
    }
    const where = p.city_id ? t(`cities.${p.city_id as CityId}`) : t('challenges.everyone');
    Alert.alert(t('admin.broadcast.confirmTitle'), t('admin.broadcast.confirmText', { where }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('admin.broadcast.send'),
        onPress: async () => {
          setBusy(true);
          try {
            const count = await sendBroadcast(
              p.title as Record<string, string>,
              (p.body as Record<string, string>) ?? {},
              (p.city_id as CityId | null) ?? null,
              (p.url as string | null) ?? null,
            );
            setDraft(toDraft(fields, null));
            await refresh();
            Alert.alert(t('admin.broadcast.sent', { count }));
          } catch (e) {
            Alert.alert(errorMessage(e));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  return (
    <AdminScreen title={t('admin.menu.broadcast')}>
      <AppText variant="secondary">{t('admin.broadcast.intro')}</AppText>
      <Card>
        <AdminForm fields={fields} draft={draft} onChange={setDraft} />
        <Button title={t('admin.broadcast.send')} onPress={onSend} loading={busy} />
      </Card>
      <AppText variant="heading">{t('admin.broadcast.history')}</AppText>
      {(history.data ?? []).map((b) => (
        <AdminRow
          key={b.id}
          title={pickLang(b.title)}
          subtitle={pickLang(b.body)}
          meta={`${formatPostTime(b.created_at)} · ${b.city_id ? t(`cities.${b.city_id}`) : t('challenges.everyone')} · ${t('admin.broadcast.recipients', { count: b.recipients })}`}
        />
      ))}
    </AdminScreen>
  );
}
