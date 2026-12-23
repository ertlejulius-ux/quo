import { Image } from 'expo-image';
import { forwardRef, type ReactNode } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { WeekReview } from '@/api/choices';
import { formatDate } from '@/i18n/format';
import { rowsFor } from '@/lib/review';
import { posterText } from '@/lib/tierColors';
import { fonts } from '@/theme';

import { AppText } from './AppText';
import { RevealMark } from './marks';

// The pictures people post. Exactly what is on the page is shared: never a map, a place
// or names, and a selfie only when someone turned it on.
// Every card is laid out in 360 x 640, which is 1080 x 1920 on an iPhone, the size of a story.
export const CARD = { width: 360, height: 640 } as const;

export type DayLook = 'photo' | 'poster' | 'print';
export type WeekLook = 'poster' | 'print';
export const dayLooks: DayLook[] = ['photo', 'poster', 'print'];
export const weekLooks: WeekLook[] = ['poster', 'print'];

// Shows a card in any size. Only the frame is scaled and rounded, the card itself stays as it is shared.
export function CardFrame({ width, corner, children }: { width: number; corner: number; children: ReactNode }) {
  const scale = width / CARD.width;
  return (
    <View style={{ width, height: CARD.height * scale, borderRadius: corner, overflow: 'hidden' }}>
      <View style={[styles.frame, { transform: [{ scale }] }]}>{children}</View>
    </View>
  );
}

function Brand({ color }: { color: string }) {
  return (
    <View style={styles.brand}>
      <RevealMark size={20} color={color} />
      <AppText allowFontScaling={false} style={[styles.brandText, { color }]}>Obliko</AppText>
    </View>
  );
}

const Title = ({ children, small, ink }: { children: string; small?: boolean; ink?: boolean }) => (
  <AppText allowFontScaling={false} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.7}
    style={[styles.title, small && styles.titleSmall, ink && { color: posterText.ink }]}>{children}</AppText>
);

const Soft = ({ children, ink }: { children: string; ink?: boolean }) => (
  <AppText allowFontScaling={false} numberOfLines={1} style={[styles.soft, ink && { color: INK_SOFT }]}>{children}</AppText>
);

type DayProps = {
  look: DayLook;
  color: string;
  title: string; // the quest
  label: string; // "Today in Graz"
  photo: string;
  selfie: string | null;
  onLoad?: (uri: string) => void;
  onError?: () => void;
};

export const DayCard = forwardRef<ViewInstance, DayProps>(function DayCard({ look, color, title, label, photo, selfie, onLoad, onError }, ref) {
  const picture = (uri: string) => (
    <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" onLoad={() => onLoad?.(uri)} onError={onError} />
  );
  if (look === 'photo') {
    return (
      <View ref={ref} collapsable={false} style={[styles.card, { backgroundColor: color }]}>
        {picture(photo)}
        {selfie ? <View style={[styles.selfie, styles.selfieTop]}>{picture(selfie)}</View> : null}
        <View style={[styles.panel, { backgroundColor: color }]}>
          <Soft>{label}</Soft>
          <Title>{title}</Title>
          <View style={styles.panelBrand}><Brand color={posterText.strong} /></View>
        </View>
      </View>
    );
  }
  if (look === 'poster') {
    return (
      <View ref={ref} collapsable={false} style={[styles.card, styles.poster, { backgroundColor: color }]}>
        <View style={styles.head}>
          <Soft>{label}</Soft>
          <Title>{title}</Title>
        </View>
        <View style={styles.window}>
          {picture(photo)}
          {selfie ? <View style={[styles.selfie, styles.selfieBottom]}>{picture(selfie)}</View> : null}
        </View>
        <Brand color={posterText.strong} />
      </View>
    );
  }
  return (
    <View ref={ref} collapsable={false} style={[styles.card, styles.table, { backgroundColor: color }]}>
      <View style={[styles.paper, styles.print]}>
        <View style={styles.printPhoto}>{picture(photo)}</View>
        <View style={[styles.printText, selfie ? styles.besideSelfie : null]}>
          <Title small ink>{title}</Title>
          <Soft ink>{label}</Soft>
        </View>
      </View>
      {selfie ? <View style={[styles.paper, styles.printSelfie]}><View style={styles.flex}>{picture(selfie)}</View></View> : null}
      <View style={styles.tableBrand}><Brand color={posterText.strong} /></View>
    </View>
  );
});

type WeekProps = {
  look: WeekLook;
  color: string;
  review: WeekReview;
  photos: string[];
  city: string;
  onLoad?: (uri: string) => void;
  onError?: () => void;
};

export const WeekCard = forwardRef<ViewInstance, WeekProps>(function WeekCard({ look, color, review, photos, city, onLoad, onError }, ref) {
  const { t } = useTranslation();
  const monday = new Date(review.week + 'T12:00:00Z');
  const sunday = new Date(monday.getTime() + 6 * 24 * 3600_000);
  const date = (d: Date) => formatDate(d, { day: 'numeric', month: 'long' });
  const rows = rowsFor(photos.length);
  const first = rows.map((_, r) => rows.slice(0, r).reduce((sum, n) => sum + n, 0));
  const print = look === 'print';
  return (
    <View ref={ref} collapsable={false} style={[styles.card, styles.poster, { backgroundColor: color }]}>
      <View style={styles.head}>
        <Title small>{t('review.cardTitle', { city })}</Title>
        <Soft>{t('review.range', { from: date(monday), to: date(sunday) })}</Soft>
      </View>
      <View style={[styles.rows, print && styles.rowsPrint]}>
        {rows.map((count, r) => (
          <View key={r} style={[styles.row, print && styles.rowPrint]}>
            {photos.slice(first[r], first[r] + count).map((uri, i) => (
              <View key={uri} style={[styles.flex, print ? [styles.paper, styles.weekPrint, { transform: [{ rotate: TILT[(first[r] + i) % TILT.length] }] }] : styles.tile]}>
                <Image source={{ uri }} style={styles.flex} contentFit="cover" onLoad={() => onLoad?.(uri)} onError={onError} />
              </View>
            ))}
          </View>
        ))}
      </View>
      <View style={styles.bottom}>
        <View style={styles.flex}>
          <AppText allowFontScaling={false} style={styles.fact}>{t('review.quests', { count: review.quests })}</AppText>
          <Soft>{t('review.days', { count: review.days })}</Soft>
        </View>
        <Brand color={posterText.strong} />
      </View>
    </View>
  );
});

const PAPER = '#FFFFFA';
const INK_SOFT = '#5B5A54';
const TILT = ['-3deg', '2.5deg', '3.5deg', '-2deg', '-3.5deg', '3deg'];

const styles = StyleSheet.create({
  flex: { flex: 1 },
  frame: { width: CARD.width, height: CARD.height, transformOrigin: 'top left' },
  card: { width: CARD.width, height: CARD.height, overflow: 'hidden' },
  title: { fontFamily: fonts.headingBold, fontSize: 32, lineHeight: 36, letterSpacing: -1, color: posterText.strong },
  titleSmall: { fontSize: 24, lineHeight: 28, letterSpacing: -0.6 },
  soft: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 19, color: posterText.soft },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  panelBrand: { paddingTop: 10 },
  brandText: { fontFamily: fonts.headingBold, fontSize: 15, lineHeight: 20, letterSpacing: -0.2 },
  // Stories lay a name bar over the top and a reply bar over the bottom.
  panel: { position: 'absolute', left: 16, right: 16, bottom: 52, borderRadius: 24, padding: 20, gap: 6 },
  poster: { paddingHorizontal: 20, paddingTop: 68, paddingBottom: 40, gap: 18 },
  head: { gap: 5 },
  window: { flex: 1, borderRadius: 22, overflow: 'hidden' },
  selfie: { position: 'absolute', width: 92, height: 115, borderRadius: 16, borderWidth: 3, borderColor: PAPER, overflow: 'hidden', backgroundColor: PAPER },
  selfieTop: { top: 72, right: 16 },
  selfieBottom: { bottom: 12, right: 12 },
  table: { alignItems: 'center', justifyContent: 'center' },
  paper: { backgroundColor: PAPER, borderRadius: 4, boxShadow: '0px 8px 22px rgba(0,0,0,0.28)' },
  print: { width: 296, padding: 12, paddingBottom: 20, gap: 14, transform: [{ rotate: '-3deg' }] },
  printPhoto: { width: 272, height: 340, overflow: 'hidden', borderRadius: 2 },
  printText: { gap: 4, paddingHorizontal: 4 },
  besideSelfie: { paddingRight: 92 },
  printSelfie: { position: 'absolute', right: 20, bottom: 66, width: 104, height: 134, padding: 6, paddingBottom: 14, transform: [{ rotate: '6deg' }] },
  tableBrand: { position: 'absolute', left: 24, bottom: 36 },
  rows: { flex: 1, gap: 8 },
  rowsPrint: { gap: 0, marginHorizontal: -6 },
  row: { flex: 1, flexDirection: 'row', gap: 8 },
  rowPrint: { gap: 0 },
  tile: { borderRadius: 16, overflow: 'hidden' },
  weekPrint: { padding: 6, paddingBottom: 14, margin: 3 },
  bottom: { flexDirection: 'row', alignItems: 'flex-end' },
  fact: { fontFamily: fonts.headingBold, fontSize: 20, lineHeight: 25, color: posterText.strong },
});
