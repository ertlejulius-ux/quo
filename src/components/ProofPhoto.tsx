import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useSignedUrl } from '@/hooks/queries';
import { makeStyles, radius } from '@/theme';

type Props = {
  backPath: string;
  frontPath: string;
  questTitle: string;
};

// The proof: big photo of the place, small selfie in the corner.
export function ProofPhoto({ backPath, frontPath, questTitle }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const back = useSignedUrl('proofs', backPath);
  const front = useSignedUrl('proofs', frontPath);

  return (
    <View
      style={styles.frame}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('feed.photoA11y', { quest: questTitle })}
    >
      {back.data ? (
        <Image source={{ uri: back.data }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      ) : null}
      {front.data ? (
        <View style={styles.inset}>
          <Image source={{ uri: front.data }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  frame: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.line,
  },
  inset: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: '28%',
    aspectRatio: 3 / 4,
    borderRadius: radius.button,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.line,
  },
}));
