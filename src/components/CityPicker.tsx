import { Check, ChevronDown, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Linking, Modal, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import type { CityId } from '@/api/types';
import { campuses } from '@/lib/campus';
import { cities, searchCities } from '@/lib/cities';
import { feedback } from '@/lib/haptics';
import { useFlag } from '@/store/remote';
import { useColors } from '@/theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { TextField } from './TextField';

type Props = {
  value?: CityId | null;
  onChange: (id: CityId) => void;
  clearable?: boolean;
  disabled?: boolean;
  compact?: boolean; // small, for a header
};

export function CityPicker({ value, onChange, clearable, disabled, compact }: Props) {
  const { t } = useTranslation();
  const allCities = useFlag('dach_cities');
  const colors = useColors();
  const [open, show] = useState(false);
  const [search, setSearch] = useState('');
  const ids = useMemo(() => {
    if (!open) return [];
    const result = searchCities(search, !allCities);
    return !search && value && cities.has(value) ? [value, ...result.filter(id => id !== value)] : result;
  }, [open, search, value, allCities]);
  const select = (id: CityId) => {
    feedback('tick');
    onChange(id);
    show(false);
  };
  return (
    <>
      <Pressable accessibilityRole="button" disabled={disabled}
        style={{ minHeight: compact ? 36 : 46, flexDirection: 'row', alignItems: 'center', gap: compact ? 4 : 8, flexShrink: 1,
          ...(compact ? { paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.line } : null) }}
        onPress={() => { setSearch(''); show(true); }}>
        <AppText variant={compact ? 'bodyStrong' : 'heading'} numberOfLines={1} style={{ flexShrink: 1, maxWidth: compact ? 130 : undefined }}>
          {value ? t(`cities.${value}`) : clearable ? t('admin.form.none') : t('cityPicker.choose')}
        </AppText>
        <ChevronDown size={compact ? 15 : 18} color={colors.accent} />
      </Pressable>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => show(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <AppText variant="title">{t('city.title')}</AppText>
              <IconButton icon={<X size={21} color={colors.text}/>} accessibilityLabel={t('common.close')} onPress={() => show(false)} />
            </View>
            <TextField autoFocus value={search} onChangeText={setSearch} autoCorrect={false} clearButtonMode="always"
              label={t('cityPicker.search')} placeholder={t('cityPicker.placeholder')} />
            <FlatList style={{flex: 1}} key={search} data={ids} keyExtractor={id => id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
              ListHeaderComponent={clearable && !search ? <Pressable onPress={() => select('')} accessibilityRole="button" style={{ paddingVertical: 16 }}><AppText>{t('admin.form.none')}</AppText></Pressable> : undefined}
              ListEmptyComponent={<AppText style={{paddingVertical: 20}}>{t('cityPicker.noMatch')}</AppText>}
              renderItem={({item}) => {
                const city = cities.get(item)!;
                return <Pressable accessibilityRole="button" accessibilityState={{selected: item === value}}
                  onPress={() => select(item)} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 0.5, borderColor: colors.line }}>
                  <View style={{flex: 1}}>
                    <AppText variant="bodyStrong">{t(`cities.${item}`)}</AppText>
                    <AppText variant="secondary">{city.region} · {city.country}{campuses[item] ? ' · ' + t('cityPicker.campus') : ''}</AppText>
                  </View>
                  {item === value && <Check size={18} color={colors.accent} />}
                </Pressable>;
              }}
            />
            <AppText variant="label" accessibilityRole="link" style={{paddingVertical: 12}} onPress={() => Linking.openURL('https://www.geonames.org/export/')}>
              {t('cityPicker.attribution')}
            </AppText>
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}
