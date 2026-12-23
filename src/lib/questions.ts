import { useRules } from '@/hooks/choices';
import { useLockStore } from '@/store/lock';
import { useUserId } from '@/store/session';
import { guideDone, useSettingsStore } from '@/store/settings';

export type Question = 'hours' | 'interests';

// What someone was never asked, because it came later or they skipped it. Interests come up
// again once in the events tab, then never on their own.
export function useQuestions() {
  const userId = useUserId();
  const asked = useSettingsStore((s) => (userId ? s.asked[userId] : undefined));
  const guided = useSettingsStore((s) => !!userId && (s.guide[userId] ?? 0) >= guideDone);
  const lockOn = useLockStore((s) => s.on && s.allowed);
  const interests = useRules().data?.interests;
  const none = !!interests && interests.length === 0;
  const times = asked?.interests ?? 0;
  const open: Question[] = !guided || !interests ? [] : [
    ...(lockOn && !asked?.hours ? ['hours' as const] : []),
    ...(none && times === 0 ? ['interests' as const] : []),
  ];
  return { open, again: guided && none && times === 1 };
}
