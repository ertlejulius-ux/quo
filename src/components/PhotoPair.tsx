import { GlassView } from 'expo-glass-effect';
import { useGlassEnabled } from '@/lib/glass';
import { Image } from 'expo-image';
import { X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { layout, makeStyles, spacing, useColors, radius } from '@/theme';

import { IconButton } from './IconButton';

type Props = {
  onLongPress?: () => void;
  onDoubleTap?: () => void; // e.g. like a friend's post; a single tap still opens the photo
  backUri?: string | null;
  frontUri?: string | null;
  label: string; // what the screen reader hears, e.g. the quest title
};

// The paired photograph: the rear photo has priority, the selfie sits at the lower
// trailing edge. Tap the selfie to swap which one is large; tap the large one to open
// it full screen. Both have labelled buttons, so nothing depends on the gesture.
// Never fall back to another photo while one is loading: an empty tint stays empty.
export function PhotoPair({ onLongPress, onDoubleTap, backUri, frontUri, label }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const glass = useGlassEnabled();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [swapped, setSwapped] = useState(false);
  const [viewer, setViewer] = useState(false);
  const lastTap = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(pending.current), []);

  function tap() {
    if (!onDoubleTap) {
      if (main) setViewer(true);
      return;
    }
    const now = Date.now();
    clearTimeout(pending.current);
    if (now - lastTap.current < 280) {
      lastTap.current = 0;
      onDoubleTap();
      return;
    }
    lastTap.current = now;
    pending.current = setTimeout(() => { if (main) setViewer(true); }, 280);
  }

  const main = swapped ? frontUri : backUri;
  const inset = swapped ? backUri : frontUri;
  const mainName = swapped ? t('photo.selfie') : t('photo.rear');
  const insetName = swapped ? t('photo.rear') : t('photo.selfie');

  return (
    <>
      <View style={styles.frame}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onLongPress={onLongPress}
          onPress={tap}
          accessibilityRole="imagebutton"
          accessibilityLabel={`${label}. ${mainName}. ${t('photo.open')}`}
          accessibilityState={{ disabled: !main }}
        >
          {main ? <Image source={{ uri: main }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        </Pressable>
        <Pressable
          style={styles.inset}
          onPress={() => setSwapped((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={t('photo.swap', { name: insetName })}
        >
          {inset ? <Image source={{ uri: inset }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        </Pressable>
      </View>
      <Modal visible={viewer} transparent animationType="fade" onRequestClose={() => setViewer(false)} statusBarTranslucent>
        <View style={[styles.viewer, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.sm }]}>
          {main ? (
            <Image source={{ uri: main }} style={glass ? StyleSheet.absoluteFill : styles.viewerImage} contentFit="contain" accessibilityLabel={`${label}. ${mainName}`} />
          ) : null}
          <View style={[styles.viewerBar, !glass && { position: 'absolute', top: insets.top + spacing.sm, right: layout.screenPadding }]}>
            <View>
              {glass && <GlassView pointerEvents="none" glassEffectStyle="clear" colorScheme="dark" tintColor={colors.canvas + '75'}
                style={{ position: 'absolute', inset: 0, borderRadius: radius.card }} />}
            <IconButton plain
              icon={<X size={24} color={colors.onDeep} />}
              onPress={() => setViewer(false)}
              accessibilityLabel={t('photo.close')}
            />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  frame: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.tint,
  },
  inset: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    width: '30%',
    aspectRatio: 4 / 5,
    borderRadius: radius.chip, // card corner minus the 12 inset
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: colors.surface,
    backgroundColor: colors.tint,
  },
  viewer: {
    flex: 1,
    backgroundColor: colors.canvas,
    paddingHorizontal: layout.screenPadding,
  },
  viewerBar: {
    alignItems: 'flex-end',
  },
  viewerImage: {
    flex: 1,
  },
}));
