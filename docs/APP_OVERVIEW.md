# App: Funktionen und Aufbau

Stand: 23. Dezember 2026. Einrichtung: `README.md`. Admin-Bereich: `docs/ADMIN.md`. Texte: `docs/SPRACHE.md`.
Was dazugehört und was nicht: `docs/FEATURE_FREEZE.md`.

## Idee

Deine Apps sind zu, bis du draußen in deiner Stadt warst. Jeden Tag stehen drei Quests zur Auswahl.
Du gehst raus, machst ein Foto und ein Selfie, und dann hast du so viel Zeit am Handy, wie du selbst eingestellt hast.
Die Sperre gibt es nur auf dem iPhone und nur in der echten App. In Expo Go und auf Android zählt die App die Zeit nur mit.

Zielgruppe: 18 bis 25, neu in der Stadt, Start in Wien und Graz. Mindestalter 18.

## Die vier Tabs

| Tab | Inhalt |
| --- | --- |
| Heute | Wochenring, eine große Quest, die zwei anderen als Zeilen, Würfel, Glocke, Profilbild (führt zum Profil) |
| Feed | Fotos von Freunden oder einer Gruppe, 24 Stunden lang. Am Ende steht „Das war's für heute.“ |
| Karte | Die eigenen Fotos an ihrem Ort, dazu die Orte von Freunden, die das erlauben |
| Events | Oben ein Tipp nach Interessen und Freunden, darunter vier weitere nach Tagen, dazu eine Seite mit allen der Woche. Nur in Städten mit mindestens zwei Kalendern |

## Regeln für Quests

- **Karten:** eine für alle in der Stadt, eine nach Interessen, eine mutigere (`openness`). Dazu eine für daheim, wenn das
  Wetter schlecht ist, es dunkel ist oder jemand daheim bleibt, und eine mit Freunden, wenn wirklich jemand in der Nähe ist.
- **Mit Freunden:** nur wenn beide es eingeschaltet haben, befreundet sind und in den letzten 3 Stunden höchstens 3 km
  auseinander waren. Mit „Geht heute nicht“ ist sie weg, ohne Nachteil.
- **Höchstens zwei am Tag** geben Zeit (`complete_choice`, `complete_event`).
- **Weg von zu Hause:** 300 m, einstellbar auf 100 oder 200. Das Handy prüft es selbst (`src/lib/home.ts`), der Server erfährt nur ja
  oder nein. Ohne gespeichertes Zuhause fragt die App vor der ersten Quest für draußen danach (`HomeSetup`).
- **Auswahl:** immer genau drei (`threeOf`). Dieselbe Aufgabe an einem anderen Ort gilt als dieselbe Quest (`private.task_of`): nie zweimal am Tag,
  2 Monate nach dem Machen und 3 Wochen nach dem Sehen nicht wieder. Die Quest für die Stadt ist für alle gleich.
- **Würfel:** dreimal am Tag (`quests.rolls_per_day`) eine neue Quest statt der für dich, an Tagen daheim statt einer für daheim (`roll_choice`).
- **Eigene Quest:** erst wenn die Würfe weg sind (Admins immer). `/quest/new`, der Titel bleibt bis zum Foto auf dem Handy (`ownQuest` in `settings.ts`),
  danach geht er mit `complete_choice(p_title)` raus und steht in `event_title`. Quest `own-quest` ist nur ein Platzhalter.
- **Text zum Foto:** `note`, höchstens 140 Zeichen (`NoteField`). Die Frage dazu kommt aus `private.task_questions`, sonst eine allgemeine (`private.question_for`).
- **Ohne Internet:** Die Quest zählt sofort und die Apps gehen auf. Die Fotos warten auf dem Handy (`src/store/outbox.ts`) und
  gehen später raus. Der Server nimmt sie bis zu drei Tage danach, jede nur einmal (`p_client_id`).
- **Daheim bleiben:** so oft man will.
- **Freie Tage:** 7 minus Wochenziel. Zeit ohne Quest. Montag beginnt alles neu.
- **Events:** Foto vor Ort, Zeit ab dem Ende des Events bis zum nächsten Abend.
- **Wetter:** `src/lib/weather.ts`, MET Norway, nur Koordinaten der Stadtmitte.

## Sperre (iPhone, ab iOS 16.4)

- Benutzt Apples Screen Time API über `react-native-device-activity`. Drei Erweiterungen laufen neben der App:
  `ActivityMonitor` (zählt und sperrt, auch wenn die App zu ist), `ShieldConfiguration` (Aussehen der Sperrseite) und
  `ShieldAction` (ihre Knöpfe). `plugins/withLockTargets.js` legt sie bei jedem Build an.
- **Rechnen:** `src/lib/lock/plan.ts` ist reine Logik mit Tests (`npm run test:lock`). `phone.ts` spricht mit iOS, `src/store/lock.ts` verbindet beides.
- **Zeit:** iOS meldet in Schritten, wie lange die gesperrten Apps benutzt wurden. Meldet es viel zu früh (Fehler in
  iOS 26), fängt die Zählung einmal neu an. Beim zweiten Mal läuft die Zeit nach der Uhr weiter.
- **Ausschalten:** Satz abschreiben, dann bis Mitternacht offen oder ganz aus. Auch weniger Apps brauchen den Satz, mehr Apps nicht.
- **Komplett sperren:** bis morgen, 3 Tage, eine Woche oder bis zu einem Tag. Eine Quest öffnet dann nichts. Früher beenden mit dem Satz.
- **Feste Sperrzeiten:** ein Zeitraum mit Wochentagen. Minuten, die übrig sind, gelten danach weiter, höchstens bis Mitternacht.
  Strenger gilt sofort, lockerer ab morgen. Beides steht nur auf dem Handy (`src/lib/lock/block.ts`).
- **Zeit ändern:** weniger gilt sofort, auch für Zeit von heute. Mehr gilt ab morgen (`minutes_next`).
- **Fünf Minuten vor Schluss** kommt eine Mitteilung, auch wenn Obliko zu ist.
- **Wenn die App nicht geht** (kein Internet, Wartung, Update nötig), kann man die Apps dort mit dem Satz öffnen. Abmelden macht alles auf.
- Welche Apps gesperrt sind, weiß nur das iPhone. Auf dem Server steht nur `lock_wanted`.

## Deine Regeln und Nachfragen

Auf „Deine Regeln“ gilt eine Änderung erst mit „Speichern“. Der Schalter für die Sperre selbst wirkt sofort. Wer nie nach Sperrzeiten oder Interessen
gefragt wurde, bekommt die Fragen einmal beim nächsten Öffnen (`src/lib/questions.ts`), Interessen noch einmal im Events-Tab.

## Teilen: dein Tag und deine Woche

Eine Seite (`src/app/share.tsx`) mit Vorschau in Story-Größe. Oben wählt man „Dein Tag“ oder „Deine Woche“, daneben den Look
(Foto, Plakat, Abzug, für die Woche Plakat und Abzug), die Farbe und ob das Selfie mit drauf ist. Geteilt wird genau das, was man sieht.

- **Tag:** nach einer Quest, auf Heute bei einer fertigen Quest und bei jedem eigenen Foto über die drei Punkte. Geht auch, solange die Fotos noch hochladen.
- **Woche:** Sonntag und Montag steht auf Heute ein Hinweis, sonst unter dem Wochenring.
- Auf dem Bild stehen nur Quest, Stadt oder Datum und Obliko. Nie eine Karte, ein genauer Ort oder Namen. Das Selfie ist am Anfang aus.
- „Bild sichern“ gibt es im Teilen-Menü erst ab Build 4, weil Apple dafür einen Berechtigungstext im Build verlangt (`src/lib/share.ts`).
- Der Schalter `share_cards` im Admin schaltet das Teilen aus.

## Gruppen

Private Gruppen kann jeder machen, man kommt mit einem Code hinein. Stadtgruppen legen wir an, dort kann jeder beitreten.
Bei jedem Foto wählt man, ob Freunde und welche Gruppen es sehen. In Stadtgruppen erscheint es erst nach 3 Stunden und ohne
Uhrzeit (`groups.city_delay_hours`), damit Fremde nicht sehen, wo jemand gerade ist. Melden und Blockieren gilt auch in Gruppen.

## Kamera

`src/components/ProofCamera.tsx`: zwei Finger zum Zoomen, Knöpfe 0,5× (wenn das Handy es kann), 1× und 2×, Blitz aus, automatisch
oder an, beim Selfie leuchtet der Bildschirm, Selbstauslöser mit 3 Sekunden.

## Onboarding

Anmelden, dann vier Fragen: Geburtstag, Stadt, Interessen, Name mit Zustimmung. Danach zeigt die App sich selbst: `src/components/Guide.tsx`
legt sich über die echten Seiten und zeigt in neun Schritten mit einem Pfeil auf das, worum es geht. Am Ende richtet man Zuhause, Sperre und Zeit ein
(`src/app/setup.tsx`). Überspringen geht immer, in den Einstellungen kann man die Erklärung noch einmal starten.

## Design

Schwarz als Standard, Waldgrün als Akzent, keine Verläufe, keine Emojis, Lucide-Icons. Farben nur über `useColors` und
`makeStyles`. Seiten scrollen nur, wenn sie Listen sind.

## Sicherheit

Jede Tabelle hat Row Level Security. Die neuen Tabellen sind ganz gesperrt, die App benutzt nur Datenbank-Funktionen.
Fotos liegen in einem privaten Speicher und kommen über Links, die ablaufen.
Archivierte und gelöschte Fotos haben einen eigenen Status, andere sehen nur `visible`. Beim Löschen bleibt die Zeile ohne Fotos, damit Woche und Zeit stimmen.
„Ich geh hin“ steht nur auf dem Handy (`src/store/plans.ts`). In `event_plans` kommt es erst mit „Freunden zeigen“.
Konto löschen geht auch für gesperrte Konten unter 18 und beendet die Verbindung zu Apple (`supabase/functions/delete-account`).
