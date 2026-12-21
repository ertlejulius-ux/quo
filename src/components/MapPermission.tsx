import { useForegroundPermissions } from 'expo-location';
import { Alert, Linking, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/hooks/queries';
import { AppText } from './AppText';
import { Button } from './Button';

export function MapPermission() {
  const [permission, request] = useForegroundPermissions();
  const de = useLanguage() === 'de';
  const { t } = useTranslation();
  if (!permission || permission.granted) return null;
  const settings = !permission.canAskAgain && Platform.OS !== 'web';
  return <>
    <AppText variant="secondary">{de
      ? 'Optional speichert Quo beim Abschluss den Ort für deine private Karte.'
      : 'Optionally save the place when you finish a quest for your private map.'}</AppText>
    <Button variant="ghost" title={settings ? t('proof.openSettings') : de ? 'Standort erlauben' : 'Allow location'}
      onPress={async () => {
        try {
          if (settings) await Linking.openSettings();
          else if (!(await request()).granted) Alert.alert(t('proof.openSettings'));
        } catch { Alert.alert(t('errors.LOCATION_UNAVAILABLE')); }
      }} />
  </>;
}
