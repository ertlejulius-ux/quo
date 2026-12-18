import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { LeaderboardScope } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { InviteCard } from '@/components/InviteCard';
import { LeaderboardList } from '@/components/LeaderboardList';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SubScreen } from '@/components/SubScreen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useLeaderboard } from '@/hooks/queries';

// Ranking among you and your friends (never public).
export default function LeaderboardScreen() {
  const { t } = useTranslation();
  const [scope, setScope] = useState<LeaderboardScope>('week');
  const board = useLeaderboard(scope);

  return (
    <SubScreen title={t('leaderboard.title')}>
      <SegmentedControl
        value={scope}
        onChange={setScope}
        options={[
          { value: 'week', label: t('leaderboard.week') },
          { value: 'month', label: t('leaderboard.month') },
          { value: 'all', label: t('leaderboard.all') },
        ]}
      />
      <AppText variant="secondary">{t('leaderboard.hint')}</AppText>
      {board.isPending ? (
        <LoadingView />
      ) : board.isError ? (
        <ErrorView error={board.error} onRetry={() => board.refetch()} />
      ) : (
        <Card>
          <LeaderboardList entries={board.data} />
        </Card>
      )}
      {(board.data?.length ?? 0) < 4 ? <InviteCard /> : null}
    </SubScreen>
  );
}
