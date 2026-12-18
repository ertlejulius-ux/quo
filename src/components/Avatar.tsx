import { Image } from 'expo-image';
import { View } from 'react-native';

import { useSignedUrl } from '@/hooks/queries';
import { fonts, makeStyles } from '@/theme';

import { AppText } from './AppText';

type Props = {
  name: string;
  path?: string | null;
  size?: number;
};

// Round profile picture. Without a picture we show the first letter.
export function Avatar({ name, path, size = 40 }: Props) {
  const styles = useStyles();
  const { data: url } = useSignedUrl('avatars', path);
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const dimension = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View
      style={[styles.circle, dimension]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {url ? (
        <Image source={{ uri: url }} style={dimension} contentFit="cover" />
      ) : (
        <AppText style={[styles.initial, { fontSize: size * 0.42 }]}>{initial}</AppText>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  circle: {
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initial: {
    fontFamily: fonts.headingBold,
    color: colors.text,
  },
}));
