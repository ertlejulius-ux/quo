import { Image } from 'expo-image';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { IconButton } from './IconButton';

type Props = {
  backUri?: string | null;
  frontUri?: string | null;
  label: string; // what the screen reader hears, e.g. the quest title
};

// The paired photograph: the rear photo has priority, the selfie sits at the lower
// trailing edge. Tap the selfie to swap which one is large; tap the large one to open
// it full screen. Both have labelled buttons, so nothing depends on the gesture.
// Never fall back to another photo while one is loading: an empty tint stays empty.
export function PhotoPair({ backUri, frontUri, label }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [swapped, setSwapped] = useState(false);
  const [viewer, setViewer] = useState(false);

  const main = swapped ? frontUri : backUri;
  const inset = swapped ? backUri : frontUri;
  const mainName = swapped ? t('photo.selfie') : t('photo.rear');
  const insetName = swapped ? t('photo.rear') : t('photo.selfie');

  return (
    <>
      <View style={styles.frame}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => main && setViewer(true)}
          accessibilityRole="imagebutton"
          accessibilityLabel={`${label}. ${mainName}. ${t('photo.open')}`}
          accessibilityState={{ disabled: !main }}
        >
          {main ? <Image source={{ uri: main }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
        </Pressable>
        <Pressable
          style={styles.inset}
          onPress={() => setSwapped((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={t('photo.swap', { name: insetName })}
        >
          {inset ? <Image source={{ uri: inset }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
        </Pressable>
      </View>
      <Modal visible={viewer} transparent animationType="fade" onRequestClose={() => setViewer(false)} statusBarTranslucent>
        <View style={[styles.viewer, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={styles.viewerBar}>
            <IconButton
              icon={<X size={24} color={colors.onDeep} />}
              onPress={() => setViewer(false)}
              accessibilityLabel={t('photo.close')}
            />
          </View>
          {main ? (
            <Image source={{ uri: main }} style={styles.viewerImage} contentFit="contain" accessibilityLabel={`${label}. ${mainName}`} />
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  frame: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: radius.button,
    overflow: 'hidden',
    backgroundColor: colors.tint,
  },
  inset: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    width: '26%',
    aspectRatio: 4 / 5,
    borderRadius: spacing.md,
    overflow: 'hidden',
    borderWidth: 2,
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
