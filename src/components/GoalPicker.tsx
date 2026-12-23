import { useTranslation } from 'react-i18next';

import { ChoiceRow } from './ChoiceRow';

// How many quests a week. The other days are off.
export function GoalPicker({ value, onChange }: { value: number; onChange: (goal: number) => void }) {
  const { t } = useTranslation();
  return <ChoiceRow options={[2, 3, 4, 5, 6, 7]} value={value} onChange={onChange} name={(count) => t('rules.goalA11y', { count })} />;
}
