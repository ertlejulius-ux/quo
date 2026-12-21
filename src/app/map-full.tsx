import { useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { GlassSurface } from '@/components/GlassSurface';
import { IconButton } from '@/components/IconButton';
import { type MapLayer, PlacesMap } from '@/components/PlacesMap';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useGlassEnabled } from '@/lib/glass';
import { goBack } from '@/lib/nav';
import { layout, makeStyles, spacing, useColors } from '@/theme';

const layers: MapLayer[] = ['all', 'mine', 'friends'];

// The real map, full screen: pan, zoom, tap pins. Close it to get back to the tabs.
export default function FullMapScreen() {
  const styles = useStyles();
  const colors = useColors();
  const glass = useGlassEnabled();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ layer?: string }>();
  const [layer, setLayer] = useState<MapLayer>(layers.includes(params.layer as MapLayer) ? (params.layer as MapLayer) : 'all');

  return (
    <View style={styles.container}>
      <PlacesMap layer={layer} interactive />
      <SafeAreaView edges={['top']} style={styles.overlay} pointerEvents="box-none">
        <View style={styles.row}>
          <View style={[styles.panel, !glass && styles.solid]}>
            {glass ? <GlassSurface radius={22} /> : null}
            <SegmentedControl
              onGlass
              value={layer}
              onChange={setLayer}
              options={[
                { value: 'all', label: t('map.all') },
                { value: 'mine', label: t('map.mine') },
                { value: 'friends', label: t('map.friends') },
              ]}
            />
          </View>
          <View style={[styles.close, !glass && styles.solid]}>
            {glass ? <GlassSurface radius={24} /> : null}
            <IconButton plain icon={<X size={22} color={colors.text} />} onPress={goBack} accessibilityLabel={t('common.close')} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.bg },
  overlay: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  panel: { flex: 1, borderRadius: 22, padding: 4 },
  close: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  solid: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
}));
