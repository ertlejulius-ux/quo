import { Check, ChevronDown, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Linking, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import type { CityId } from '@/api/types';
import { campuses } from '@/lib/campus';
import { cities, searchCities } from '@/lib/cities';
import { feedback } from '@/lib/haptics';
import { useColors } from '@/theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { TextField } from './TextField';

type Props = {
  value?: CityId | null;
  onChange: (id: CityId) => void;
  clearable?: boolean;
  disabled?: boolean;
};

export function CityPicker({ value, onChange, clearable, disabled }: Props) {
  const { t, i18n } = useTranslation();
  const de = i18n.language === 'de';
  const colors = useColors();
  const [open, show] = useState(false);
  const [search, setSearch] = useState('');
  const ids = useMemo(() => {
    if (!open) return [];
    const result = searchCities(search);
    return !search && value && cities.has(value) ? [value, ...result.filter(id => id !== value)] : result;
  }, [open, search, value]);
  const select = (id: CityId) => {
    feedback('tick');
    onChange(id);
    show(false);
  };
  return (
    <>
      <Pressable accessibilityRole="button" disabled={disabled}
        style={{ minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}
        onPress={() => { setSearch(''); show(true); }}>
        <AppText variant="heading" style={{ flexShrink: 1 }}>
          {value ? t(`cities.${value}`) : clearable ? t('admin.form.none') : de ? 'Stadt wählen' : 'Choose city'}
        </AppText>
        <ChevronDown size={18} color={colors.accent} />
      </Pressable>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => show(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <AppText variant="title">{t('city.title')}</AppText>
              <IconButton icon={<X size={21} color={colors.text}/>} accessibilityLabel={t('common.close')} onPress={() => show(false)} />
            </View>
            <TextField autoFocus value={search} onChangeText={setSearch} autoCorrect={false} clearButtonMode="always"
              label={de ? 'Ort suchen' : 'Search places'} placeholder="Wien, München, Zürich …" />
            <FlatList style={{flex: 1}} key={search} data={ids} keyExtractor={id => id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
              ListHeaderComponent={clearable && !search ? <Pressable onPress={() => select('')} accessibilityRole="button" style={{ paddingVertical: 16 }}><AppText>{t('admin.form.none')}</AppText></Pressable> : undefined}
              ListEmptyComponent={<AppText style={{paddingVertical: 20}}>{de ? 'Kein Treffer. Versuch einen Nachbarort.' : 'No match. Try a nearby town.'}</AppText>}
              renderItem={({item}) => {
                const city = cities.get(item)!;
                return <Pressable accessibilityRole="button" accessibilityState={{selected: item === value}}
                  onPress={() => select(item)} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 0.5, borderColor: colors.line }}>
                  <View style={{flex: 1}}>
                    <AppText variant="bodyStrong">{t(`cities.${item}`)}</AppText>
                    <AppText variant="secondary">{city.region} · {city.country}{campuses[item] ? ' · ' + (de ? 'Events & Quests' : 'Events & quests') : ''}</AppText>
                  </View>
                  {item === value && <Check size={18} color={colors.accent} />}
                </Pressable>;
              }}
            />
            <AppText variant="label" accessibilityRole="link" style={{paddingVertical: 12}} onPress={() => Linking.openURL('https://www.geonames.org/export/')}>
              {de ? 'Ortsdaten bearbeitet' : 'Adapted places'} · GeoNames · CC BY 4.0
            </AppText>
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}
