import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { useColors } from '@/theme';

import { AppText } from './AppText';

type Props = {
  index: number;
  count: number;
  more?: boolean;
  loading?: boolean;
  onChange: (page: number) => void;
};

export function PageControls({ index, count, more, loading, onChange }: Props) {
  const { t } = useTranslation();
  const colors = useColors();
  if (count < 2 && !more) return null;
  const last = index >= count - 1 && !more;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('pager.previous')}
        style={{ padding: 12 }} disabled={!index || loading} onPress={() => onChange(index - 1)}>
        <ChevronLeft size={20} color={index ? colors.text : colors.line} />
      </Pressable>
      <AppText variant="label" accessibilityLiveRegion="polite">
        {loading ? '…' : index + 1 + ' / ' + count + (more ? '+' : '')}
      </AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={t('pager.next')}
        style={{ padding: 12 }} disabled={last || loading} onPress={() => onChange(index + 1)}>
        <ChevronRight size={20} color={last ? colors.line : colors.text} />
      </Pressable>
    </View>
  );
}
