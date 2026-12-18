# Quo design spec: a pocket field journal for the city

Short on purpose. The code is the source of truth. Tokens live in `src/theme/colors.ts` (Moos, light and dark), nothing in this document replaces them.

## Idea

Warm paper, precise type, moss-green ink, candid photographs. The quest gets you outside, the photo pair tells the story, the map remembers where you have been. No notebook textures, no handwriting, no stamps.

## Three signature details

| Detail | Where it lives | Rules |
|---|---|---|
| **The opening in the fog** | `components/marks/RevealMark.tsx`, `RevealIcon.tsx`, app icon, splash, quest card, share card | Three-by-three soft cells, middle open. Under 28 pt only the four corners. A brand mark: it never shows a place and never stands for a reward. Real reveals come from server data (`RevealGrid`: plain squares, no map, no coordinates). |
| **The paired photograph** | `components/PhotoPair.tsx` (`ProofPhoto` wraps it for signed URLs) | 4:5 frame. Rear photo large, selfie at the lower trailing edge, about a quarter wide, with a `surface` keyline. Tap the selfie: swap. Tap the large photo: full screen. Both are labelled buttons. Used in the review step and the friends feed. |
| **The week line** | `components/WeekLine.tsx`, `lib/weekLine.ts` | Seven days, five shapes: complete = filled cell with check, today = open cell with dot, missed = open cell with dash, frozen = diamond with crystal, future = small dot. Every day has an accessible date and status. A future day is never missed, and a day before the account existed is never missed either (`joined` from the server). Same component on Today and Profile. |

Other drawn pieces: `FlameIcon` (outline or filled, the filled state is the selected state), `FrozenDayIcon`, and the badge family (`components/Badge.tsx`): five silhouettes by kind (arch = streaks, cell = places, circle = friends, hexagon = quests, diamond = levels). Earned = solid, locked = dashed outline plus "3 / 10" text.

## Hierarchy per screen

- **Heute**: wordmark once, streak (drawn flame) and bell. Week line. One large quest surface (reveal mark, title, description, duration and XP, place, **Quest starten** directly beneath). Easy alternative and weekly boss are flat rows under a hairline, not more cards. **Quest tauschen** is separate and states the swaps left. After completion the button is replaced by the confirmed state. The boost is shown next to the XP it changes. Challenges and announcements only when active.
- **Freunde**: invite action in the header, friend requests only when there are any, one line of who was out today (nudge only for friends with an open streak, max three), the duel (one deep surface with a tie state, or a quiet row), a link to the weekly ranking, then the continuous feed. A post is flat: author row, photo pair, quest title and tagged friends, flame and comments. The `location_verified` chip is gone from the feed on purpose: nothing in a post hints at a venue.
- **Karte**: unchanged logic (fog, cells and districts). Compact header, one district bar with an expandable list, text equivalent for screen readers.
- **Profil**: identity, level and XP, week line, streak and freezes, four stat rows (label and number, one ink), badges, explorer numbers, month. Sections are a heading plus a hairline, not cards. Other people see only what their relationship allows.
- **Capture**: intro (assignment, photo rules, location note) before any permission prompt. Camera on `canvas`, preview 4:5, one instruction line ("Zeig, was du gefunden hast." / "Jetzt du."), progress 1 of 2, shutter always in the same place. Review: photo pair, retake place or selfie separately, tag friends, audience line, one send button.
- **Result**: confirmed XP, one lead change (level before milestone before map), the actual new cells as plain squares, one grouped breakdown without zero rows, badges. Share card is location-free by default.

## Tokens in use

`bg` page, `surface` cards and tab bar, `line` hairlines only (never the sole mark of a control), `text`, `muted` for metadata, `accent` for primary action and completion, `accentDeep` + `onDeep` + `onDeepMuted` for the duel and share card, `warm` for the flame only, `tint` for placeholders, `canvas` for camera and photo viewer. Type: Space Grotesk for numbers and headings, Inter for the rest, tabular figures on counters, text scaling up to 1.8x.

## Component states worth remembering

| Component | States |
|---|---|
| Quest card | open, boosted, done |
| Week line day | complete, today, missed, frozen, future, before joining |
| Flame action | not given, given (filled + `selected`) |
| Photo pair | loading (empty tint, never another photo), loaded, swapped, full screen |
| Capture | intro, permission missing, rear, front, review, submitting, location problem (denied, inaccurate, unavailable, too far), checking after unknown result, stale quest |
| Duel | none, pending (sent or received), running, tied, finished |

## Data and rules touched

- Migration `20261220000000_week_line.sql`: `streak_frozen_days` (own rows only, RLS), trigger that records days a freeze covered, `get_my_progress` returns `today`, and per day `frozen` and `joined`.
- Config read with defaults: `location.min_accuracy_m` (100), plus the existing `map.cell_size_m`, `map.reveal_radius_cells`, `location.max_accuracy_bonus_m`, `coop.max_tags`.
- Unknown upload result: photos stay uploaded, Today is read from the server, and only a confirmed completion closes the flow. XP is never given on the device.
- Back from background: today and progress are refetched.

## Not done / needs a device

Nothing here was run on a phone or simulator. Shapes and icons were rendered in a browser only; screens were checked with the type checker, the linter and a full Android bundle.
