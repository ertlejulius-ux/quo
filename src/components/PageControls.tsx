import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { useLanguage } from '@/hooks/queries';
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
  const de = useLanguage() === 'de';
  const colors = useColors();
  if (count < 2 && !more) return null;
  const last = index >= count - 1 && !more;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={de ? 'Zurück' : 'Previous'}
        style={{ padding: 12 }} disabled={!index || loading} onPress={() => onChange(index - 1)}>
        <ChevronLeft size={20} color={index ? colors.text : colors.line} />
      </Pressable>
      <AppText variant="label" accessibilityLiveRegion="polite">
        {loading ? '…' : index + 1 + ' / ' + count + (more ? '+' : '')}
      </AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={de ? 'Weiter' : 'Next'}
        style={{ padding: 12 }} disabled={last || loading} onPress={() => onChange(index + 1)}>
        <ChevronRight size={20} color={last ? colors.line : colors.text} />
      </Pressable>
    </View>
  );
}
