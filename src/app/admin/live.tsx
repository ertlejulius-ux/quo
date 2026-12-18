import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  type BoostRow,
  type ChallengeRow,
  deleteBoost,
  deleteChallenge,
  fetchBoosts,
  fetchChallengesAdmin,
  upsertBoost,
  upsertChallenge,
} from '@/api/admin';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { AdminRow } from '@/components/admin/AdminRow';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { EditorModal } from '@/components/admin/EditorModal';
import { type Field, pickLang, toLocalDateTime } from '@/components/admin/form';
import { useAdminQuery, useAdminRefresh, useOptions } from '@/components/admin/useAdmin';
import { formatNumber } from '@/i18n/format';

type Tab = 'boosts' | 'challenges';

function defaultPeriod() {
  const now = Date.now();
  return { starts_at: new Date(now).toISOString(), ends_at: new Date(now + 7 * 24 * 3600 * 1000).toISOString() };
}

function isLive(active: boolean, startsAt: string, endsAt: string) {
  const now = Date.now();
  return active && new Date(startsAt).getTime() <= now && new Date(endsAt).getTime() > now;
}

// Live events: XP boosts ("double XP weekend") and community challenges
// ("Graz: 500 quests this week, everyone gets 50 XP").
export default function AdminLiveScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('boosts');
  const boosts = useAdminQuery(['boosts'], fetchBoosts);
  const challenges = useAdminQuery(['challenges'], fetchChallengesAdmin);
  const refresh = useAdminRefresh();
  const { cityOptions, tierOptions } = useOptions();
  const [boost, setBoost] = useState<BoostRow | 'new' | null>(null);
  const [challenge, setChallenge] = useState<ChallengeRow | 'new' | null>(null);

  const boostFields: Field[] = [
    { key: 'name', label: t('admin.live.boostName'), type: 'localized', hint: t('admin.live.boostNameHint') },
    { key: 'multiplier', label: t('admin.live.multiplier'), type: 'number', decimal: true, required: true, hint: t('admin.live.multiplierHint') },
    { key: 'tier', label: t('admin.live.onlyTier'), type: 'select', options: tierOptions, allowEmpty: true },
    { key: 'city_id', label: t('admin.city'), type: 'select', options: cityOptions, allowEmpty: true },
    { key: 'starts_at', label: t('admin.startsAt'), type: 'datetime', required: true },
    { key: 'ends_at', label: t('admin.endsAt'), type: 'datetime', required: true },
    { key: 'active', label: t('admin.active'), type: 'switch' },
  ];
  const challengeFields: Field[] = [
    { key: 'title', label: t('admin.ann.title'), type: 'localized', required: true },
    { key: 'description', label: t('admin.quests.description'), type: 'localized', multiline: true },
    { key: 'target', label: t('admin.live.target'), type: 'number', required: true, hint: t('admin.live.targetHint') },
    { key: 'reward_xp', label: t('admin.live.reward'), type: 'number', hint: t('admin.live.rewardHint') },
    { key: 'city_id', label: t('admin.city'), type: 'select', options: cityOptions, allowEmpty: true },
    { key: 'starts_at', label: t('admin.startsAt'), type: 'datetime', required: true },
    { key: 'ends_at', label: t('admin.endsAt'), type: 'datetime', required: true },
    { key: 'active', label: t('admin.active'), type: 'switch' },
  ];

  const currentBoost = boost && boost !== 'new' ? boost : null;
  const currentChallenge = challenge && challenge !== 'new' ? challenge : null;
  const activeQuery = tab === 'boosts' ? boosts : challenges;

  return (
    <AdminScreen
      title={t('admin.menu.live')}
      onAdd={() => (tab === 'boosts' ? setBoost('new') : setChallenge('new'))}
      refreshing={activeQuery.isRefetching}
      onRefresh={() => activeQuery.refetch()}
    >
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: 'boosts', label: t('admin.live.boosts') },
          { value: 'challenges', label: t('admin.live.challenges') },
        ]}
      />
      <AppText variant="secondary">{tab === 'boosts' ? t('admin.live.boostsIntro') : t('admin.live.challengesIntro')}</AppText>

      {activeQuery.isPending ? (
        <LoadingView />
      ) : activeQuery.isError ? (
        <ErrorView error={activeQuery.error} onRetry={() => activeQuery.refetch()} />
      ) : tab === 'boosts' ? (
        (boosts.data ?? []).length === 0 ? (
          <EmptyView title={t('admin.empty')} />
        ) : (
          boosts.data!.map((b) => {
            const live = isLive(b.active, b.starts_at, b.ends_at);
            return (
              <AdminRow
                key={b.id}
                title={`${pickLang(b.name) || t('boost.title', { multiplier: formatNumber(b.multiplier) })} · ×${formatNumber(b.multiplier)}`}
                subtitle={[
                  b.tier ? t(`tiers.${b.tier}`) : t('admin.live.allTiers'),
                  b.city_id ? t(`cities.${b.city_id}`) : t('challenges.everyone'),
                ].join(' · ')}
                meta={`${toLocalDateTime(b.starts_at)} → ${toLocalDateTime(b.ends_at)}`}
                muted={!live}
                right={live ? <Chip label={t('admin.liveNow')} tone="olive" /> : undefined}
                onPress={() => setBoost(b)}
              />
            );
          })
        )
      ) : (challenges.data ?? []).length === 0 ? (
        <EmptyView title={t('admin.empty')} />
      ) : (
        challenges.data!.map((c) => {
          const live = isLive(c.active, c.starts_at, c.ends_at);
          return (
            <AdminRow
              key={c.id}
              title={pickLang(c.title)}
              subtitle={`${t('admin.live.targetShort', { target: formatNumber(c.target) })} · ${c.reward_xp} XP · ${
                c.city_id ? t(`cities.${c.city_id}`) : t('challenges.everyone')
              }`}
              meta={`${toLocalDateTime(c.starts_at)} → ${toLocalDateTime(c.ends_at)}`}
              muted={!live}
              right={live ? <Chip label={t('admin.liveNow')} tone="olive" /> : undefined}
              onPress={() => setChallenge(c)}
            />
          );
        })
      )}

      <EditorModal
        visible={!!boost}
        title={currentBoost ? pickLang(currentBoost.name) || t('admin.live.boost') : t('admin.live.newBoost')}
        fields={boostFields}
        initial={currentBoost ? { ...currentBoost } : { multiplier: 2, active: true, ...defaultPeriod() }}
        onSave={(p) => upsertBoost({ ...p, id: currentBoost?.id }).then(refresh)}
        onDelete={currentBoost ? () => deleteBoost(currentBoost.id).then(refresh) : undefined}
        onClose={() => setBoost(null)}
      />
      <EditorModal
        visible={!!challenge}
        title={currentChallenge ? pickLang(currentChallenge.title) : t('admin.live.newChallenge')}
        fields={challengeFields}
        initial={
          currentChallenge
            ? { ...currentChallenge }
            : { target: 500, reward_xp: 50, active: true, ...defaultPeriod() }
        }
        onSave={(p) => upsertChallenge({ ...p, id: currentChallenge?.id }).then(refresh)}
        onDelete={currentChallenge ? () => deleteChallenge(currentChallenge.id).then(refresh) : undefined}
        onClose={() => setChallenge(null)}
      />
    </AdminScreen>
  );
}
