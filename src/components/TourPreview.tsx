import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { cardColors, posterText } from '@/lib/tierColors';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

type Props = { tab: 'today' | 'feed' | 'map' | 'events' };

const WIDTH = 256;
const HEIGHT = 300;

// A small drawn example of each tab for the tour. Only decoration, hidden from screen readers.
export function TourPreview({ tab }: Props) {
  const styles = useStyles();
  const [scale, setScale] = useState(0);
  const Preview = previews[tab];
  return (
    <View
      style={styles.frame}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setScale(Math.min(1.25, (width - 32) / WIDTH, (height - 32) / HEIGHT));
      }}
    >
      {scale > 0 ? (
        <View style={[styles.canvas, { transform: [{ scale }] }]}>
          <Preview />
        </View>
      ) : null}
    </View>
  );
}

function Today() {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.stack}>
      <View style={[styles.quest, { backgroundColor: cardColors.city }]}>
        <AppText variant="heading" style={styles.light}>{t('tour.example.quest')}</AppText>
        <View style={styles.button}>
          <AppText variant="label" style={{ color: cardColors.city }}>{t('choice.start')}</AppText>
        </View>
      </View>
      {(['own', 'brave'] as const).map((kind) => (
        <View key={kind} style={[styles.line, { backgroundColor: cardColors[kind] }]}>
          <AppText variant="bodyStrong" style={styles.light} numberOfLines={1}>{t(`choice.kind.${kind}`)}</AppText>
        </View>
      ))}
    </View>
  );
}

function Feed() {
  const styles = useStyles();
  return (
    <View style={[styles.card, styles.fill]}>
      <Person name="Lena" detail="18:42" />
      <View style={styles.fill}>
        <Photo tone={0} style={styles.fill} />
        <Photo tone={1} style={styles.selfie} />
      </View>
    </View>
  );
}

function MapView() {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={[styles.card, styles.fill, styles.map]}>
      <View style={[styles.road, { top: 84, left: -20, width: 320, transform: [{ rotate: '-12deg' }] }]} />
      <View style={[styles.road, { top: 190, left: -20, width: 320, transform: [{ rotate: '8deg' }] }]} />
      <View style={[styles.road, { top: 140, left: -40, width: 340, transform: [{ rotate: '76deg' }] }]} />
      {[[44, 40], [172, 96], [84, 206]].map(([left, top]) => (
        <Photo key={left} tone={left % 3} style={[styles.pin, { left, top }]} />
      ))}
      <View style={[styles.avatar, styles.friend]}>
        <AppText variant="label" style={{ color: colors.onDeep }}>L</AppText>
      </View>
    </View>
  );
}

function Events() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <>
      {(['flea', 'concert', 'film'] as const).map((key, i) => (
        <View key={key} style={[styles.card, styles.row, styles.event]}>
          <View style={styles.fill}>
            <AppText variant="label">{['10:00', '19:30', '21:00'][i]}</AppText>
            <AppText variant="bodyStrong">{t(`tour.example.${key}`)}</AppText>
          </View>
          <ChevronRight size={18} color={colors.muted} />
        </View>
      ))}
    </>
  );
}

function Person({ name, detail }: { name: string; detail: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.row}>
      <View style={styles.avatar}>
        <AppText variant="label" style={{ color: colors.onDeep }}>{name.slice(0, 1)}</AppText>
      </View>
      <View>
        <AppText variant="bodyStrong">{name}</AppText>
        <AppText variant="label">{detail}</AppText>
      </View>
    </View>
  );
}

// Stands in for a photo: a flat shape with a horizon and a sun.
function Photo({ tone, style }: { tone: number; style: object | object[] }) {
  const styles = useStyles();
  return (
    <View style={[styles.photo, { backgroundColor: ['#B9CFC6', '#E3C9A8', '#A9BCCB'][tone] }, style]}>
      <View style={[styles.ground, { backgroundColor: ['#5F8A78', '#B07B4F', '#5B7A91'][tone] }]} />
      <View style={styles.sun} />
    </View>
  );
}

const previews = { today: Today, feed: Feed, map: MapView, events: Events };

const useStyles = makeStyles((colors) => ({
  frame: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  canvas: { width: WIDTH, height: HEIGHT, gap: spacing.md, justifyContent: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    gap: spacing.md,
    overflow: 'hidden',
  },
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stack: { flex: 1, gap: spacing.sm },
  quest: { flex: 1, borderRadius: radius.card, padding: spacing.lg, justifyContent: 'space-between' },
  line: { height: 48, borderRadius: radius.control, paddingHorizontal: spacing.lg, justifyContent: 'center' },
  light: { color: posterText.strong },
  button: {
    height: 40,
    borderRadius: radius.control,
    backgroundColor: '#FFFFFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { borderRadius: radius.thumb, overflow: 'hidden' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%' },
  sun: { position: 'absolute', top: '16%', right: '16%', width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFFFFA' },
  selfie: { position: 'absolute', top: spacing.sm, left: spacing.sm, width: 60, height: 80, borderWidth: 2, borderColor: colors.surface },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  map: { padding: 0 },
  road: { position: 'absolute', height: 14, backgroundColor: colors.line },
  pin: { position: 'absolute', width: 52, height: 52, borderWidth: 3, borderColor: '#FFFFFA' },
  friend: { position: 'absolute', left: 178, top: 218, backgroundColor: colors.warm },
  event: { paddingHorizontal: spacing.lg },
}));
