import { MapPin } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import type { Region } from 'react-native-maps';
import { useTranslation } from 'react-i18next';

import { useMyProfile } from '@/hooks/queries';
import { cities } from '@/lib/cities';
import { errorMessage, getErrorCode } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { useHome } from '@/lib/home';
import { getCheckInLocation, getRoughLocation } from '@/lib/location';
import type { HomePosition } from '@/store/settings';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { HomeMap, type HomeMapHandle } from './HomeMap';

const CLOSE = 0.006; // about 600 metres on the screen
const EXACT = 0.025; // further out nobody can hit their own house

// Home on a map, so it also works when someone is not there right now.
// The place stays on this phone.
export function HomeSetup({ onDone, onLater }: { onDone: () => void; onLater?: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { home, meters, save } = useHome();
  const city = cities.get(useMyProfile().data?.city_id ?? 'vienna') ?? cities.get('vienna')!;
  const map = useRef<HomeMapHandle>(null);
  const [first] = useState<Region>(() => {
    const delta = home ? CLOSE : 0.09;
    const { latitude, longitude } = home ?? city;
    return { latitude, longitude, latitudeDelta: delta, longitudeDelta: delta };
  });
  const [region, setRegion] = useState(first);
  const [locating, setLocating] = useState(false);
  const exact = region.latitudeDelta <= EXACT;

  function show(place: HomePosition, delta = CLOSE) {
    const next = { ...place, latitudeDelta: delta, longitudeDelta: delta };
    map.current?.animateToRegion(next, 350);
    setRegion(next);
  }

  // Already allowed: start near the person instead of in the middle of the city.
  useEffect(() => {
    if (home) return;
    let gone = false;
    getRoughLocation().then((here) => { if (here && !gone) show(here, 0.02); }, () => {});
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function atHome() {
    setLocating(true);
    try {
      const here = await getCheckInLocation(true);
      if (here) show(here);
      feedback('tick');
    } catch (e) {
      const denied = getErrorCode(e) === 'LOCATION_DENIED';
      Alert.alert(denied ? t('home.noLocation') : errorMessage(e), undefined, denied
        ? [{ text: t('common.done'), style: 'cancel' }, { text: t('proof.openSettings'), onPress: () => Linking.openSettings() }] : undefined);
    } finally {
      setLocating(false);
    }
  }

  function keep() {
    save({ latitude: region.latitude, longitude: region.longitude });
    feedback('success');
    onDone();
  }

  return (
    <View style={styles.page}>
      <View style={styles.head}>
        <AppText variant="title" accessibilityRole="header">{t('home.setupTitle')}</AppText>
        <AppText variant="body">{t('home.setupText', { meters })}</AppText>
      </View>
      <View style={styles.map}>
        <HomeMap ref={map} first={first} onMove={setRegion} label={t('home.mapA11y')}
          onTap={(place) => show(place, Math.min(region.latitudeDelta, 0.01))} />
        {/* The tip of the pin is the middle of the map. */}
        <View pointerEvents="none" style={styles.center}>
          <MapPin size={44} color={colors.onDeep} fill={colors.brand} strokeWidth={1.6} style={styles.pin} />
        </View>
      </View>
      <View style={styles.footer}>
        <AppText variant="secondary" style={styles.centered} accessibilityLiveRegion="polite">{t(exact ? 'home.pinReady' : 'home.pinHint')}</AppText>
        <Button title={t('home.confirm')} onPress={keep} disabled={!exact} />
        <Button title={t('home.atHome')} variant="secondary" onPress={atHome} loading={locating} />
        {onLater ? <Button title={t('home.later')} variant="ghost" onPress={onLater} /> : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: layout.screenPadding, gap: spacing.lg },
  head: { gap: spacing.sm, paddingTop: spacing.sm },
  map: { flex: 1, minHeight: 120, borderRadius: radius.poster, overflow: 'hidden', backgroundColor: colors.surface },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  pin: { marginBottom: 40 },
  footer: { gap: spacing.sm, paddingBottom: spacing.md },
  centered: { textAlign: 'center' },
}));
