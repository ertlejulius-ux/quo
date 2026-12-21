# Feature-Freeze für den ersten Test

Ziel der nächsten 90 Tage: **500 Leute an einem Ort**, die jede Woche mindestens eine Quest machen.
Bis die Zahlen im Admin-Bereich unter **Zahlen** stimmen, wird nichts Neues gebaut.

## Was zum Kern gehört (bleibt an)

| Bereich | Flag |
| --- | --- |
| Tages-Quest, Foto-Paar, Streak, XP, Level | immer an |
| Freunde, Feed (nur Freunde), Wochen-Duell | `leaderboard`, `nudges`, `friend_suggestions` |
| Karte mit Nebel | immer an |
| Uni-Quests und Veranstaltungen am Campus (Tab „Events") | `campus` |
| Einladungen, Teilen, Erfolge, Neu würfeln | `invites`, `share_cards`, `achievements`, `quest_reroll` |
| Push und Benachrichtigungen | `push_notifications`, `notifications_inbox` |
| Gemeinsame Ziele der Stadt | `community_challenges` |
| Mit Freunden markieren (Bonus-XP) | `coop_tags` |

## Was ausgeschaltet ist (Code bleibt, Schalter ist aus)

| Funktion | Flag | Wirkung, wenn aus |
| --- | --- | --- |
| Stories (24 Stunden sichtbar) | `stories` | Leiste im Feed und Schalter in den Einstellungen verschwinden |
| Selfie-Antworten | `selfie_replies` | Kamera-Symbol unter Beiträgen verschwindet |
| Emoji-Auswahl | `emoji_reactions` | Es gibt nur die Standard-Reaktion (Herz) |
| Quest-Vorschläge | `quest_ideas` | Button auf „Heute → Mehr" verschwindet |
| Tagesrätsel (Mini-Sudoku) | `daily_puzzle` | Statt Rätsel gibt es nur die leichte Quest und „Zurück zur Quest" |
| XP-Shop | `xp_shop` | Einträge in Einstellungen und Profil verschwinden |
| Städte in ganz DACH | `dach_cities` | Städtesuche zeigt nur Städte mit Campus-Inhalten |
| Gemeinsam mit einem Handy | `together` | Gruppen-Quests fehlen |
| Stadt-Events | `city_events` | Events-Liste fehlt (der Tab bleibt wegen `campus`) |
| Wochenend-Abenteuer | `weekend` | Fehlen |
| Monats-Fotojournal | `memories` | Fehlt |

Alle Schalter lassen sich im Admin-Bereich unter **Flags** ohne App-Update wieder einschalten.
Der Events-Tab verschwindet erst, wenn `campus`, `city_events` und `weekend` alle aus sind.

## Die fünf Zahlen (Admin → Zahlen)

Berechnet aus Quest-Abschlüssen, Freundschaften und Einladungen. Es werden keine Einzelpersonen verfolgt.
Verhältnisse erscheinen erst, wenn mindestens 5 Personen dahinterstehen.

| Zahl | Bedeutung | Richtwert |
| --- | --- | --- |
| Aktivierung | Neue Leute mit 3 Freunden und 1 Quest in den ersten 3 Tagen | ≥ 40 % |
| Wiederkehr Tag 1 / 7 / 30 | Wer nach 1, 7 oder 30 Tagen wieder eine Quest macht | ≥ 40 / 20 / 10 % |
| Quests pro Person | Abgeschlossene Quests pro aktiver Person und Woche | ≥ 3 |
| Einladungen pro Person | Anmeldungen über Links pro aktiver Person in 30 Tagen | ≥ 0,5 |
| Meldungen pro 100 Beiträge | Gemeldete Beiträge in 30 Tagen | ≤ 2 |

Die Richtwerte sind Faustregeln, keine Fakten. Nach den ersten echten Daten anpassen.

## Neue Funktionen wieder freigeben

1. Erst wenn Aktivierung und Wiederkehr Tag 7 über dem Richtwert liegen.
2. Eine Funktion nach der anderen, jeweils im Admin unter Flags einschalten, eine Woche beobachten.
3. Funktionen, die Fotos anderer Leute zeigen (Stories, Selfie-Antworten), erst mit Meldeweg und Moderation.

## Noch zu tun vor dem Start

- Impressum, Datenschutz und Nutzungsbedingungen mit echten Texten füllen (die Seiten sind Platzhalter).
- Name „Quo" auf Markenkonflikte prüfen.
- Echte Tests auf iPhone und Android (bisher nur Typprüfung, Lint, Datenbanktests und Bundle-Export).
