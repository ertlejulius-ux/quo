import { Library } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useTranslation } from "react-i18next";

import type { CityId } from "@/api/types";
import { AppText } from "@/components/AppText";
import {
  type EventFilter,
  EventFilters,
  SourcesSheet,
  useCityEvents,
} from "@/components/CityCalendar";
import { EdgeSwipe } from "@/components/EdgeSwipe";
import { CityPicker } from "@/components/CityPicker";
import { EventDeck, SavedEvents } from "@/components/EventDeck";
import { IconButton } from "@/components/IconButton";
import { Screen } from "@/components/Screen";
import { Outings } from "@/components/Outings";
import { useMyProfile, useToday } from "@/hooks/queries";
import { spacing, useColors } from "@/theme";

// Events as a stack of cards: left = go on, right = keep. Kept events sit underneath.
// The page does not scroll. City and sources live in the top right, like the bell on Today.
export default function EventsScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const profile = useMyProfile().data;
  const [picked, pick] = useState<CityId>();
  const city = picked ?? profile?.city_id ?? "vienna";
  const [filter, setFilter] = useState<EventFilter>("all");
  const [sources, showSources] = useState(false);
  const { events, today: day, loading, failed } = useCityEvents(city, filter);
  const today = useToday();

  return (
    <View style={{ flex: 1 }}>
      <Screen
        scroll={false}
        swipeTabs={false}
        title={t("tabs.events")}
        headerRight={
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.xs,
            }}
          >
            <CityPicker
              compact
              value={city}
              onChange={(id) => {
                pick(id);
                setFilter("all");
              }}
            />
            <IconButton
              icon={<Library size={22} color={colors.text} />}
              accessibilityLabel={t("calendar.sourcesTitle")}
              onPress={() => showSources(true)}
            />
          </View>
        }
      >
        {today.data ? (
          <Outings
            day={today.data.date}
            dailyDone={today.data.completed_slot !== null}
          />
        ) : null}
        <EventFilters value={filter} onChange={setFilter} />
        {loading && !events.length ? (
          <View
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : (
          <EventDeck key={city + filter} events={events} today={day} />
        )}
        {failed.length ? (
          <AppText
            variant="label"
            style={{ color: colors.muted, textAlign: "center" }}
            numberOfLines={1}
          >
            {t("calendar.unavailable")} · {failed.join(", ")}
          </AppText>
        ) : null}
        <SavedEvents today={day} />
        <SourcesSheet
          city={city}
          visible={sources}
          onClose={() => showSources(false)}
        />
      </Screen>
      <EdgeSwipe previous="index" next="profile" />
    </View>
  );
}
