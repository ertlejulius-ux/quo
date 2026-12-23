import { useTranslation } from 'react-i18next';

import { Wheel } from './Wheel';

const STEP = 5;
const minutes = Array.from({ length: 120 / STEP + 1 }, (_, i) => String(i * STEP));

// Minutes per quest, 0 to 2 hours.
export function TimeWheel({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  const { t } = useTranslation();
  return (
    <Wheel values={minutes} index={Math.round(value / STEP)} onChange={(i) => onChange(i * STEP)} unit={t('rules.unit')}
      label={t('rules.timeTitle')} spoken={(i) => t('rules.minutesLong', { count: i * STEP })} />
  );
}
