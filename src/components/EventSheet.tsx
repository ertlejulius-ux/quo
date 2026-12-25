import { router } from 'expo-router';
import { Check, Clock, ExternalLink, MapPin, Navigation, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Linking, Platform, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Listing } from '@/api/calendars';
import { inviteToEvent } from '@/api/together';
import { useChoices } from '@/hooks/choices';
import { useEventInvites } from '@/hooks/useEventInvites';
import type { usePlans } from '@/hooks/usePlans';
import { wayTo } from '@/lib/directions';
import { errorMessage } from '@/lib/errors';
import { eventKey, HOUR, kindOf, placeOf, remindAt, times } from '@/lib/events';
import { feedback } from '@/lib/haptics';
import { requestNotificationPermission } from '@/lib/notifications';
import { kindColors, posterText } from '@/lib/tierColors';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { clockOf, useDayName, useGoingWords } from './EventRow';
import { FriendPickSheet } from './FriendPickSheet';
import { PosterChip, PosterFact, PosterFrame, usePosterStyles } from './Poster';
import { SettingsRow } from './SettingsRow';
import { Sheet } from './Sheet';

type Props = { event: Listing | null; now: number; plans: ReturnType<typeof usePlans>; gone?: boolean; onClose: () => void };

export function EventSheet({ event, onClose, ...rest }: Props) {
  return (
    <Sheet visible={!!event} title="" onClose={onClose}>
      {event ? <Details event={event} onClose={onClose} {...rest} /> : null}
    </Sheet>
  );
}

// One event: when, where, who else. Going there is the main thing, on the spot it is the photo.
function Details({ event, now, plans, gone, onClose }: Props & { event: Listing }) {
  const styles = useStyles();
  const colors = useColors();
  const poster = usePosterStyles();
  const { t } = useTranslation();
  const choices = useChoices().data;
  const day = useDayName(now)(event);
  const plan = plans.planOf(event);
  const friends = plans.friendsAt(event);
  const who = useGoingWords()(friends);
  const [busy, setBusy] = useState(false);
  const [silent, setSilent] = useState(false); // notifications are not allowed
  const [picking, setPicking] = useState(false);
  const { enabled: canInvite, invites, reload: reloadInvites } = useEventInvites();
  const asked = invites.filter((i) => i.mine && i.event_key === eventKey(event));
  const { start, end, known } = times(event);
  const clock = clockOf(event);
  const place = placeOf(event);
  const here = now >= start - HOUR && now <= end + HOUR;
  const full = !!choices && choices.done >= choices.max;
  // Done already: today, or for a single evening since it started.
  const title = event.title.trim().slice(0, 120);
  const visited = !!choices?.events?.some((e) => e.title === title
    && (e.day === choices.date || (end - start <= 24 * HOUR && Date.parse(e.at) >= start - HOUR)));
  const reminds = remindAt(event) > now;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try { await action(); } catch (e) { Alert.alert(errorMessage(e)); } finally { setBusy(false); }
  }

  async function onJoin() {
    // Ask first, then join: the reminder is planned the moment someone is going.
    const allowed = !reminds || (await requestNotificationPermission().catch(() => false));
    plans.join(event);
    feedback('tick');
    setSilent(!allowed);
  }

  function checkIn() {
    onClose();
    router.push({
      pathname: '/quest/[id]',
      params: {
        id: 'event', title: event.title, startsAt: new Date(start).toISOString(),
        ...(known ? { endsAt: new Date(known).toISOString() } : {}), ...(place ? { place } : {}),
      },
    });
  }

  const text = visited ? t('events.done')
    : gone ? t('events.gone')
    : here ? t(full ? 'errors.DAY_FULL' : 'events.hereText')
    : !plan ? t('events.laterText')
    : !reminds ? t('events.laterText')
    : silent ? t('events.silent')
    : t(event.dayOnly ? 'events.remindMorning' : 'events.remind');

  const open = (url: string) => Linking.openURL(url).catch(() => Alert.alert(t('calendar.linkUnavailable')));
  async function invite(people: string[], group: string | null) {
    const sent = await inviteToEvent(eventKey(event), event, start, people, group);
    await reloadInvites();
    Alert.alert(sent ? t('events.sent', { count: sent }) : t('events.sentNone'));
  }
  return (
    <ScrollView contentContainerStyle={styles.details}>
      <PosterFrame color={kindColors[kindOf(event)]} style={styles.poster}>
        <PosterChip label={t(`calendar.filter.${kindOf(event)}`)} />
        <View style={{ gap: spacing.md }}>
          <AppText variant="label" style={poster.soft}>{day}</AppText>
          <AppText style={poster.headline}>{event.title}</AppText>
          <View style={poster.facts}>
            {clock ? <PosterFact icon={<Clock size={13} color={posterText.soft} />} text={clock} /> : null}
            {place ? <PosterFact icon={<MapPin size={13} color={posterText.soft} />} text={place} /> : null}
          </View>
        </View>
      </PosterFrame>

      {who ? (
        <View style={styles.friends}>
          <View style={styles.stack}>
            {friends.slice(0, 4).map((f, i) => <View key={f.user_id} style={i > 0 && { marginLeft: -10 }}><Avatar name={f.display_name} path={f.avatar_path} size={34} /></View>)}
          </View>
          <AppText variant="bodyStrong" style={styles.flex}>{who}</AppText>
        </View>
      ) : null}

      {asked.length ? (
        <View>
          {asked.map((i) => (
            <AppText key={i.id} variant="secondary">{t(i.coming === null ? 'events.answerOpen' : i.coming ? 'events.answerYes' : 'events.answerNo', { name: i.display_name })}</AppText>
          ))}
        </View>
      ) : null}

      <AppText variant="secondary">{text}</AppText>
      {event.source.url.startsWith('server:') ? <AppText variant="label">{t('events.source', { name: event.source.name })}</AppText> : null}

      <View style={{ gap: spacing.sm }}>
        {visited ? null
          : here && !full ? <Button title={t('events.here')} cue="start" onPress={checkIn} />
          : plan ? <Button title={t('events.going')} variant="secondary" loading={busy} icon={<Check size={18} color={colors.text} />} accessibilityHint={t('events.leaveHint')} onPress={() => run(() => plans.leave(plan))} />
          : here ? null
          : <Button title={t('events.join')} onPress={onJoin} />}
        {plan ? (
          <SettingsRow label={t('events.share')} description={t('events.shareText')} value={plan.friends} onValueChange={(on) => { if (!busy) void run(() => plans.share(plan, on)); }} />
        ) : null}
        {canInvite && !gone && end > now ? (
          <Button title={t('events.invite')} variant="secondary" icon={<UserPlus size={18} color={colors.text} />} onPress={() => setPicking(true)} />
        ) : null}
        <View style={styles.links}>
          {place ? (
            <Button title={t('events.way')} variant="secondary" style={styles.flex} icon={<Navigation size={18} color={colors.text} />}
              onPress={() => open(wayTo(`${place}, ${t(`cities.${event.source.city}`)}`, Platform.OS === 'ios'))} />
          ) : null}
          {event.url ? (
            <Button title={t('events.openLink')} variant="secondary" style={styles.flex} icon={<ExternalLink size={18} color={colors.text} />} onPress={() => open(event.url)} />
          ) : null}
        </View>
      </View>
      <FriendPickSheet visible={picking} title={t('events.invite')} groups onClose={() => setPicking(false)} onSend={invite} />
    </ScrollView>
  );
}

const useStyles = makeStyles(() => ({
  details: { flexGrow: 1, gap: spacing.lg, paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xl },
  poster: { flex: 0, minHeight: 280 },
  friends: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stack: { flexDirection: 'row' },
  flex: { flex: 1 },
  links: { flexDirection: 'row', gap: spacing.sm },
}));
