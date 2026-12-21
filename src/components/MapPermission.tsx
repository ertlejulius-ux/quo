import { useForegroundPermissions } from 'expo-location';
import { Alert, Linking, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from './AppText';
import { Button } from './Button';

export function MapPermission() {
  const [permission, request] = useForegroundPermissions();
  const { t } = useTranslation();
  if (!permission || permission.granted) return null;
  const settings = !permission.canAskAgain && Platform.OS !== 'web';
  return <>
    <AppText variant="secondary">{t('map.locationHint')}</AppText>
    <Button variant="ghost" title={settings ? t('proof.openSettings') : t('map.allowLocation')}
      onPress={async () => {
        try {
          if (settings) await Linking.openSettings();
          else if (!(await request()).granted) Alert.alert(t('proof.openSettings'));
        } catch { Alert.alert(t('errors.LOCATION_UNAVAILABLE')); }
      }} />
  </>;
}
