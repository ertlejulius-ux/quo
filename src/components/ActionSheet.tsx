import { useGlassEnabled } from '@/lib/glass';
import { GlassSurface } from './GlassSurface';
import { Modal, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { layout, makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';

export type SheetOption = {
  label: string;
  onPress: () => void;
  destructive?: boolean;
};

type Props = {
  visible: boolean;
  title?: string;
  options: SheetOption[];
  onClose: () => void;
};

// A simple menu that slides up from the bottom (works the same on iOS and Android).
export function ActionSheet({ visible, title, options, onClose }: Props) {
  const styles = useStyles();
  const glass = useGlassEnabled();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, glass && { backgroundColor: 'transparent' }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
      />
      <View style={[styles.sheet, glass ? {
        marginHorizontal: spacing.md, marginBottom: Math.max(spacing.md, insets.bottom),
        paddingBottom: spacing.md, backgroundColor: 'transparent',
      } : { paddingBottom: insets.bottom + spacing.lg }]}>
        {glass && <GlassSurface radius={30} />}
        {title ? (
          <AppText variant="label" style={styles.title} accessibilityRole="header">
            {title}
          </AppText>
        ) : null}
        {options.map((option) => (
          <Pressable
            key={option.label}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              // Wait until the sheet is gone (iOS can't show an alert during the animation).
              setTimeout(option.onPress, 300);
            }}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
          >
            <AppText
              variant="bodyStrong"
              style={option.destructive ? styles.destructive : undefined}
            >
              {option.label}
            </AppText>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={({ pressed }) => [styles.option, styles.cancel, pressed && styles.pressed]}
        >
          <AppText variant="bodyStrong">{t('common.cancel')}</AppText>
        </Pressable>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(33,30,25,0.4)',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.cardLarge,
    borderTopRightRadius: radius.cardLarge,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    gap: spacing.xs,
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  option: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
  },
  pressed: {
    backgroundColor: colors.bg,
  },
  destructive: {
    color: colors.warm,
  },
  cancel: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
  },
}));
