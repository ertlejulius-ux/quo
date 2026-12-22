# App: Funktionen und Design

Stand: 18. Dezember 2026. Dieses Dokument beschreibt, was die App kann und wie sie aussieht.
Technische Einrichtung steht in `README.md`, der Admin-Bereich in `docs/ADMIN.md`.

---

## 1. Die Idee in drei Sätzen

Jeden Tag bekommst du eine kleine Quest in deiner Stadt (Wien oder Graz). Du beweist sie mit
einem Foto nach vorne, einem Selfie und einem Standort-Check. Dafür gibt es XP, einen Streak,
Abzeichen und ein Stück aufgedeckte Karte. Alles andere (Freunde, Duelle, Rangliste) macht
daraus ein Spiel mit Leuten, die du kennst.

**Zielgruppe:** 18 bis 25 Jahre, Wien und Graz. Mindestalter 18, geprüft beim Start.

**Grundregeln**
- Kein öffentlicher Feed. Beiträge sehen nur Freunde.
- Kein Live-Standort. Der Ort wird nur für den Check benutzt und nie anderen gezeigt.
- Keine Glücksspiel-Mechaniken, keine kaufbare Währung.
- Fotos liegen in einem privaten Speicher. Nur du und deine Freunde dürfen sie sehen.
- Deutsch und Englisch, jederzeit umschaltbar.

---

## 2. Die vier Tabs

| Tab | Inhalt |
|---|---|
| **Heute** | Die Quest des Tages, Streak, Wochenübersicht, Boss der Woche, Boost-Hinweise, Community-Challenges, Banner vom Team |
| **Freunde** | Wer heute schon dabei war (mit Anstupsen), Feed der Freunde, Duelle, Wochen-Rangliste, Einladen |
| **Karte** | Deine Stadt unter Nebel. Jede Quest deckt ein Stück auf |
| **Profil** | Level, XP, vier Stats, Streak, Streak-Freezes, Abzeichen, Einstellungen |

Oben auf **Heute** sitzt die Glocke (Benachrichtigungen).

---

## 3. Anmelden und Onboarding

**Anmelden**
- E-Mail mit 6-stelligem Code (Standard)
- Apple und Google (brauchen eigene Konten und einen eigenen Build)
- Telefon mit SMS-Code: abgeschaltet, per Feature-Flag `phone_login` einschaltbar, weil SMS Geld kosten

**Onboarding: eine Frage pro Seite**, oben ein Zurück-Pfeil und ein Fortschrittsbalken

| Schritt | Frage | Pflicht |
|---|---|---|
| 1 | Geburtstag (die Datenbank prüft: mindestens 18) | ja |
| 2 | Mut-Level: Gemütlich, Ein bisschen mutig, Bring it on | ja |
| 3 | Stadt: Wien oder Graz | ja |
| 4 | Anzeigename | ja |
| 5 | Benutzername (mit Live-Prüfung, ob er frei ist) | ja |
| 6 | Profilfoto | nein |
| 7 | Einladungscode (nur wenn Einladungen aktiv sind) | nein |
| 8 | Erinnerungen erlauben | nein |
| 9 | AGB und Datenschutz zustimmen | ja |

Wer unter 18 ist, sieht einen Sperrbildschirm, auch nach Neuinstallation.

---

## 4. Quests

**Tägliche Zuteilung.** Jeder bekommt pro Tag eine **Hauptquest** und eine leichte
**Alternative (Easy)**. Der Tag wechselt um Mitternacht Wiener Zeit.

| Mut-Level | Hauptquests kommen aus |
|---|---|
| 1 Gemütlich | Explore |
| 2 Ein bisschen mutig | Explore, Social Light |
| 3 Bring it on | Social Light, Brave |

| Stufe | XP | Stats (Mut / Neugier / Sozial / Entdecker) |
|---|---|---|
| Easy | 10 | 0 / 1 / 0 / 1 |
| Explore | 25 | 0 / 2 / 0 / 2 |
| Social Light | 40 | 1 / 0 / 3 / 0 |
| Brave | 75 | 3 / 1 / 1 / 0 |
| Boss (eine pro Woche) | 200 | 3 / 2 / 2 / 3 |

Es gibt aktuell 20 Start-Quests in Deutsch und Englisch. Ein Quest hat Titel, Beschreibung,
Dauer und optional einen festen Ort mit Radius (10 bis 5.000 m).

**Quest tauschen.** Die Hauptquest lässt sich einmal pro Tag tauschen (Admin-Wert
`quests.rerolls_per_day`).

**Ablauf einer Quest**
1. Quest öffnen und starten.
2. **Rückkamera:** Foto von dem, was du gefunden hast.
3. **Frontkamera:** Selfie.
4. **Standort-Check** (nur wenn die Quest einen festen Ort hat): Du musst im Radius sein. Bei
   schlechtem GPS gibt es etwas Toleranz (Standard bis 50 m).
5. Optional: bis zu 3 Freunde markieren.
6. Abschicken. Der Server prüft Fotos, Ort und Tag und vergibt XP.

Die Fotos werden verkleinert und in einen privaten Speicher geladen. Der genaue Standort wird
nicht gespeichert. Für deine eigene Karte bleibt nur ein auf etwa 100 m gerundeter Punkt.

**Erfolgsbildschirm.** Zeigt XP (zählen hoch), Level-Up, Streak, Bonusse (Boost, Co-op,
Einladung, Streak-Freeze), neue Abzeichen, Stat-Zuwächse, Meilensteine und eine
**Teilen-Karte** (Bild für Instagram oder WhatsApp). Beim ersten Mal fragt die App nach der
Push-Erlaubnis.

---

## 5. XP, Level, Stats

- **Level:** Gesamt-XP für Level *n* = 50 × (n − 1) × n. Level 2 bei 100 XP, Level 5 bei 1.000,
  Level 10 bei 4.500.
- **Vier Stats:** Mut, Neugier, Sozial, Entdecker. Jede Quest erhöht sie je nach Stufe.
- **Streak:** Aufeinanderfolgende Tage mit einer erledigten Quest.
- **Streak-Freeze:** Rettet einen verpassten Tag. Man bekommt sie durch Meilensteine, Einladungen
  und Abzeichen. Maximal 3 gleichzeitig (Admin-Wert `streak.max_freezes`).
- **Meilensteine** mit Bonus-XP und Freezes: 3, 7, 14, 30, 50, 100 und 365 Tage.
- **XP-Boosts:** Das Team kann Zeiträume mit mehr XP festlegen (zum Beispiel doppelt am
  Wochenende, nur Graz, nur Brave-Quests).

---

## 6. Soziales

**Freunde**
- Suche per Benutzername, Anfragen annehmen oder ablehnen
- Freundesvorschläge (Freunde von Freunden)
- Blockieren: Blockierte können dich nicht finden und nichts von dir sehen

**Feed.** Nur Freunde sehen deine Beiträge: Rückfoto, Selfie, Quest, Streak und wer markiert
war. Reagieren mit der **Flamme**, kommentieren, melden.

**Anstupsen.** In der Freunde-Liste siehst du, wer heute schon dabei war. Wessen Streak in
Gefahr ist, kannst du anstupsen (Standard bis zu 5 pro Tag). Das gibt eine Push-Nachricht.

**Co-op.** Wenn zwei Freunde sich am selben Tag gegenseitig auf ihrer Quest markieren, bekommen
beide Bonus-XP (Standard 15).

**Duelle.** Du forderst einen Freund für eine Woche (Montag bis Sonntag) heraus. Wer mehr XP
sammelt, gewinnt. Pro Person ein offenes Duell pro Woche.

**Rangliste.** Wöchentliche XP-Rangliste unter deinen Freunden.

**Einladen.** Jeder hat einen persönlichen Code und Link (`tagesquest://invite/CODE`, plus
Landingpage `website/invite.html`). Wenn der Eingeladene seine erste Quest erledigt hat, gibt es
XP für beide und einen Freeze für den Einladenden. Das Limit pro Einladendem und Monat und die
Frist für den Code sind einstellbar.

**Profile.** Fremde sehen nur Name und gemeinsame Freunde. Freunde sehen Level, Streak,
Abzeichen und letzte Quests.

---

## 7. Karte mit Nebel

- Die Stadt ist verdeckt. Jede erledigte Quest deckt ihr Feld und die Felder darum auf.
- Das Raster hat Felder von etwa 250 m, aufgedeckt wird standardmäßig 3 × 3 Felder.
- Oben stehen aufgedeckte Felder und Fläche in km². Ein Balken zeigt, wie viele Bezirke
  entdeckt sind. Die Liste der Bezirke lässt sich aufklappen.
- Nur du siehst deine Karte.
- Admin-Werte: `map.cell_size_m` und `map.reveal_radius_cells`.
- **Noch offen:** Die Bezirke sind bisher nur Mittelpunkte. Mit echten Grenzen (data.gv.at)
  gibt es dann auch einen Prozentwert pro Bezirk.

---

## 8. Abzeichen und Challenges

**15 Abzeichen** (jedes mit Icon und XP-Belohnung, im Admin änderbar):
erste Quest, 10 / 50 / 100 Quests, 3 / 7 / 30 / 100 Tage Streak, 5 / 15 Bezirke,
Level 5 / 10, 5 Brave-Quests, 10 Social-Quests, erster Boss.

**Community-Challenges.** Ein gemeinsames Ziel einer Stadt (zum Beispiel 1.000 Quests in einer
Woche) mit Belohnung zum Abholen. Das Team legt sie im Admin an.

---

## 9. Benachrichtigungen

- **Erinnerungen (lokal auf dem Handy):** täglich um 10:00 und abends um 19:00, wenn dein Streak
  in Gefahr ist. Die Uhrzeiten sind im Admin einstellbar.
- **Push vom Server:** Freundesanfragen, Flammen, Kommentare, Anstupser, Duelle, Abzeichen und
  Nachrichten vom Team. Jede Art lässt sich einzeln abschalten.
- **Glocke:** Alle Benachrichtigungen stehen auch in der App.
- Push funktioniert nicht in Expo Go, erst im eigenen Build.

---

## 10. Einstellungen

Profil bearbeiten, Blockierte Personen, **Darstellung** (Hell, Dunkel, Wie am Gerät), Sprache
(Deutsch, English, Wie am Gerät), Erinnerungen, Push-Kategorien, Einladen, AGB, Datenschutz,
Support, Abmelden, **Konto löschen** (löscht Profil, Fotos und Daten), Admin (nur für Teammitglieder).

---

## 11. Admin-Bereich

Nur für Konten in der Tabelle `admins`. Rollen: **Moderator** (Meldungen, Nutzer) und **Admin** (alles).
Alle Änderungen werden im Audit-Log gespeichert und gelten ohne App-Update.

Dashboard, Meldungen, Nutzer (sperren, XP und Freezes gutschreiben), Konfiguration,
Feature-Flags (mit Prozent-Rollout, nach Stadt, Plattform und App-Version), Banner, Texte
überschreiben, Push an alle oder eine Stadt, Quests, Quest-Planung, Live-Events (Boosts und
Challenges), Abzeichen, Stufen, Audit-Log. Dazu Wartungsmodus, Zwangs-Update und Code-Updates ohne
Store (EAS Update). Details in `docs/ADMIN.md`.

---

## 12. Sicherheit und Datenschutz

- **Row Level Security** auf jeder Tabelle. XP, Streak und Stats kann die App nicht selbst
  schreiben, nur über geprüfte Server-Funktionen.
- Kein Service-Key in der App.
- Fotos nur für dich und Freunde lesbar (signierte Links, 1 Stunde gültig).
- Gemeldete Beiträge und Kommentare sind sofort für Freunde ausgeblendet, bis ein Admin sie prüft.
- Konto löschen entfernt Daten und Fotos.
- Server in der EU (Frankfurt).

---

## 13. Design

### Haltung
Ruhig, gut lesbar und professionell, mit etwas Humor in der Sprache. Wenig Farbe, viel Platz,
eine Sache pro Screen im Vordergrund. Keine Verläufe, keine Emojis, Linien-Icons.

### Farben ("Moos")

| Rolle | Hell | Dunkel | Verwendung |
|---|---|---|---|
| `bg` | `#F4F1EA` | `#121A15` | Hintergrund |
| `surface` | `#FBF9F4` | `#1A241D` | Karten, Tab-Leiste, Eingabefelder |
| `line` | `#DDD8CB` | `#2B3A2F` | Rahmen, Trenner |
| `text` | `#1E2A22` | `#E8EDE4` | Text |
| `muted` | `#5C6A60` | `#9AAA9F` | Zweiter Text, inaktive Icons |
| `accent` | `#3F6B4F` | `#86B898` | Hauptbuttons, Fortschritt, "erledigt" |
| `onAccent` | `#FFFFFF` | `#0D1510` | Text auf `accent` |
| `accentDeep` | `#1F3A2B` | `#223F2F` | Dunkle Karten (Duell, Einladung) |
| `onDeep` | `#F1EFE7` | `#EEF1EA` | Text auf `accentDeep` |
| `onDeepMuted` | `#C9D2C8` | `#AEBDB2` | Zweiter Text auf dunklen Karten |
| `warm` | `#A5532F` | `#E0845C` | Streak-Flamme, Warnungen (nur Icons und große Zahlen) |
| `tint` | `#E7E3D5` | `#25302A` | Weiche Chips und Hinweise |
| `canvas` | `#121A15` | `#070B09` | Immer dunkler Hintergrund (Kamera, Fotos) |

Die Farben stehen nur in `src/theme/colors.ts`. In Bildschirmen steht nie ein Hex-Code.
Der Dunkelmodus folgt dem Handy oder der Auswahl in den Einstellungen.

### Schrift
- **Überschriften und Zahlen:** Space Grotesk (SemiBold und Bold)
- **Fließtext:** Inter (Regular, Medium, SemiBold, Bold)

| Stil | Schrift | Größe / Zeile |
|---|---|---|
| display | Space Grotesk Bold | 40 / 44 |
| title | Space Grotesk Bold | 28 / 34 |
| heading | Space Grotesk SemiBold | 20 / 26 |
| body | Inter | 16 / 24 |
| bodyStrong | Inter SemiBold | 16 / 24 |
| secondary | Inter | 14 / 20 |
| label | Inter Medium | 12 / 16 |

Die Schrift wächst mit der Systemeinstellung bis zum 1,8-fachen.

### Abstände und Formen
- Abstände in Vierer-Schritten: 4, 8, 12, 16, 20, 24, 32. Seitenrand 20.
- Ecken: Buttons 16, Karten 20, große Karten 24, Pillen voll rund.
- Mindestgröße für alles Antippbare: 44 × 44. Hauptbutton 54 hoch.

### Bausteine
Button (primary, secondary, ghost, light, danger), Karte (normal, gestrichelt, dunkel), Chip,
Eingabefeld, Auswahlkarte, Checkbox, Segment-Schalter, Fortschrittsbalken, Stat-Balken,
Streak-Pille, Wochenstreak, Quest-Karte, Feed-Karte, Duell-Karte, Einladungskarte,
Teilen-Karte, Abzeichen-Raster, Ranglisten-Zeile, Avatar, Wort-Logo "quo".

### Bewegung
Sanftes Einblenden der Karten (leicht versetzt), Pop beim Erfolg, hochzählende XP, wachsender
Fortschrittsbalken. Alles schaltet sich ab, wenn am Handy "Bewegung reduzieren" an ist.

### Bedienbarkeit
Mindestkontrast 4,5 : 1 für Text (Ausnahme: `warm` nur für Icons und große Zahlen), Screenreader-
Beschriftungen für alle Knöpfe und Fortschrittsanzeigen, Zurück-Wege auf jedem Screen,
Haptik beim Erfolg.

### Bewusste Lücken
- Splash-Bild und App-Icon haben noch die alten Farben.
- Kein eigener Look über Farben hinaus: Formen, Icons und Illustrationen sind noch Standard
  (lucide-Linien-Icons).

---

## 14. Technik in Kürze

Expo (SDK 58), React Native, TypeScript, Expo Router, Supabase (Postgres, Auth, Storage, Edge
Functions), React Query, zustand, i18next. Texte nur in `src/i18n/locales/de.json` und `en.json`.
Code und Namen auf Englisch.

---

## 15. Was noch fehlt

| Thema | Stand |
|---|---|
| Echte Bezirksgrenzen für die Karte | offen (data.gv.at) |
| Eigene Formen, Icons, Animationen | offen |
| Texte natürlicher machen | offen |
| Apple- und Google-Login | brauchen Konten |
| Öffentliche Profile | bewusst nicht gebaut (Datenschutz, Foto-Prüfung) |
| Echte AGB und Datenschutzseite | Platzhalter |
| Bundle-ID `at.tagesquest.app` | Platzhalter |
| Test auf echten Geräten | noch nicht passiert |

## Design update (field journal)

The visual language and screen structure were reworked. See `DESIGN_SPEC.md` for the three signature details (opening in the fog, paired photograph, week line), the new Today, Friends and Profile layouts, the capture flow with intro and per-photo retake, the result screen with the new map cells, and the location-free share card.

## Update: Karte, Heute, Events und Tabs

- **Tabs:** Feed, Karte, **Heute**, Events, Profil. Auf Feed, Heute, Events und Profil kann man seitlich wischen. Auf der Karte nur, wenn die Wischbewegung am Bildschirmrand beginnt.
- **Karte:** Der Nebel ist entfernt, in allen Städten. Es ist eine normale Karte mit den eigenen Orten und den Orten von Freunden. Freunde sehen einen Ort nur, wenn die Person das beim Anlegen des Profils oder später in den Einstellungen erlaubt hat. Voreinstellung: aus. Orte erscheinen erst nach 24 Stunden (Admin-Einstellung `map.share_delay_hours`), sind auf etwa 100 m gerundet und nur für angenommene Freunde sichtbar. Ausschalten blendet alles sofort aus.
- **Heute:** Fortschrittsbalken statt Wochenleiste (Tippen zeigt die Tage). Das Plakat hat die Farbe der Schwierigkeit, mehr Infos und den Freunde-Stapel. Ein Tipp auf den Stapel zeigt, wer dabei ist, und Vorschläge (Freunde von Freunden).
- **Events:** Heute und die nächsten drei Tage als große Karten nach Tagen, danach eine kompakte Liste. Campus-Quests stehen oben.
- Entfallen: Nebel, Bezirks-Fortschritt auf dem Profil, Aufdeck-Anzeige nach der Quest.

## Update: Alternative per Zufall würfeln

- Auf Heute führt "Alternative würfeln" zu einem Würfel-Screen. Der Server wählt zufällig eine Quest (Easy, Explore oder Social Light, nie die Tages-Quest). Die App spielt nur die Walzen-Animation ab und landet auf dem echten Ergebnis. Bei "Bewegung reduzieren" erscheint das Ergebnis sofort.
- Bis zu 3 Würfe pro Tag (`quests.rolls_per_day`). Ist das Flag `quest_reroll` aus, gibt es genau einen Wurf. Das Ergebnis bleibt für den Tag gespeichert.
- Der Fortschrittsbalken der Woche zeigt keine Zahl mehr. Antippen klappt Tage und Daten auf.
- Zurück-Wege: Unterseiten, Modals und Admin-Seiten fallen auf den Start zurück, wenn es keinen Verlauf gibt (App per Link oder Mitteilung geöffnet). Auf Android führt Zurück von jedem Tab zuerst zu Heute.

## Update: Wischen wie bei Instagram, Events ruhiger

- Die fünf Tabs liegen jetzt in einem Pager (`expo-router/js-top-tabs`). Die Seiten folgen dem Finger, die nächste Seite schiebt sich ein und die Pille unten läuft mit. Auf der Karte ist Wischen ausgeschaltet, weil dort der Finger die Karte verschiebt. Von Feed oder Heute aus kann man auf die Karte wischen, zurück geht es über die Leiste.
- Dafür entfällt die native Liquid-Glass-Leiste von iOS 26. Die eigene Pillen-Leiste gilt auf allen Geräten.
- Events: keine Chip-Leiste mehr. Kategorien sind eine ruhige Textzeile mit Farbpunkt, "Quellen und Programme" steht am Ende der Liste.
- Leere und Lade-Zustände sitzen in der Mitte der freien Fläche. Das Quest-Plakat ist niedriger und der Inhalt steht mittig.

## Update: Kein Name, gleicher Kopf, Glas-Leiste, Karten-Vorschau

- Arbeitstitel Obliko (nur unter dem App-Symbol). In der App noch kein Name: Überall steht statt des Schriftzugs das neutrale Zeichen (die Quadrate). Texte sagen "die App" statt eines Namens. Das URL-Schema `tagesquest://` und die Bundle-IDs bleiben technisch gleich.
- Alle Tabs haben denselben Kopf: Zeichen links, Aktionen rechts. Den Seitennamen hören nur Screenreader.
- Die Tab-Leiste schwebt über dem Inhalt, mit Liquid Glass auf iOS 26 (sonst helle Fläche mit Schatten). Man kann mit dem Finger über die Leiste ziehen, um Tabs zu wechseln, und die Seiten selbst wischen.
- Karte: im Tab eine eingerahmte Vorschau, die Wischen durchlässt. Antippen öffnet die echte Karte im Vollbild (`/map-full`).

## Update: Apple-Leiste zurück, Karte groß, Feed und Profil ruhiger

- iOS 26: wieder die echte Apple Liquid-Glass-Tableiste (`NativeTabs`), mit Schieben über die Leiste. Wischen auf der Seite wechselt den Tab (ohne Mitgleiten). Andere Geräte: Pager mit mitlaufender Pille wie zuvor.
- Karte: füllt fast die ganze Seite, Filter als kleine Glas-Leiste oben links, Vollbild-Knopf oben rechts, Infos als eine kleine Zeile darunter. Wischen geht über die Karte hinweg.
- Feed: Profilbild im Kopf, Doppeltipp aufs Foto gibt ein Herz, Emoji-Knopf entfernt (lange drücken bleibt), gefülltes Herz wenn geliked.
- Profil: Bild und Name mittig, drei Zahlen auf einen Blick (Level, Streak, Quests im Monat), eine Zeile bis zum nächsten Level, kompakte Woche.

## Update: Wischen mit Gesture Handler, Event-Stapel, Farben

- Wischen zwischen Tabs auf iOS 26 läuft jetzt über `react-native-gesture-handler` in jeder Seite (`src/lib/tabSwipe.ts`): die Seite folgt dem Finger ein Stück und blendet aus, dann öffnet der nächste Tab.
- Nur der Feed scrollt richtig. Karte und Events sind feste Seiten (`Screen scroll={false}`).
- Karte: füllt die ganze Seite, keine Infos mehr darunter.
- Würfeln: große, zentrierte Bühne mit drehendem Würfel, Ergebnis als großes Plakat.
- Events: Karten-Stapel. Rechts wischen = merken, links = weiter, Knöpfe dafür auch da. Gemerkte Events stehen klein darunter (nur auf dem Handy gespeichert). Stadt und Quellen oben rechts. Campus-Quests wanderten auf Heute.
- Einstellungen: "Farbe der App" mit sieben Farben, ohne XP-Sperre.
- Migration `20261228000000_admin_julius.sql`: das bestehende Konto @julius wird Admin.

## Update: Test-Modus für Admins

- Migration `20261229000000_admin_test_mode.sql`: Admins (nur Rolle `admin`) würfeln und tauschen unbegrenzt, machen Quests ohne Standortnachweis (der Server zählt sie als vor Ort) und können mit `admin_reset_my_day()` den eigenen Tag zurücksetzen.
- In der App: Auf Heute erscheint nach einer erledigten Quest "Test: Tag zurücksetzen". Die Standortprüfung wird für Admins übersprungen. `get_today` liefert `test_mode`.
- XP aus Test-Quests bleiben stehen.

## Update: Einheitliches Design über alle Tabs

Ein Satz Regeln für jede Seite, im Code als gemeinsame Bausteine:

- **Ecken** (`radius` in `src/theme/spacing.ts`): Etikett 8, kleine Foto-Kachel 10, Bedienelemente (Buttons, Felder, Tage) 16, Karten und Fotos 20, Plakate und Karte 28, runde Knöpfe als Kapsel. Innere Ecken sind die äußeren minus Abstand.
- **Plakat** (`src/components/Poster.tsx`): Quest, Würfeln und Event nutzen dieselbe Fläche, Höhe, Ecke, dasselbe Zeichen im Hintergrund, Etikett oben links, Überschrift 34 pt, Fakten als Kapseln (Zeit, Ort, XP) und den hellen Button unten im Plakat.
- **Abschnitte** (`SectionLabel`): kleines graues Label mit Haarlinie darüber.
- **Blätter** (`Sheet`): gleiche Kopfzeile mit Titel links und Schließen rechts, gleiche Ränder.
- **Kopfzeile**: Zeichen links, rechts nur Symbole in 24 pt ohne Rahmen (Streak, Glocke, Stadt, Hinzufügen, Woche, Einstellungen).
- **Seiten ohne Scrollen**: Heute, Karte, Events, Profil. Es scrollen nur Feed, Einstellungen, Listen und Blätter.
