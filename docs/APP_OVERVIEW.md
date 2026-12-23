# App: Funktionen und Aufbau

Stand: 23. Dezember 2026. Einrichtung: `README.md`. Admin-Bereich: `docs/ADMIN.md`. Texte: `docs/SPRACHE.md`.
Was dazugehört und was nicht: `docs/FEATURE_FREEZE.md`.

## Idee

Deine Apps sind zu, bis du draußen in deiner Stadt warst. Jeden Tag stehen drei Quests zur Auswahl.
Du gehst raus, machst ein Foto und ein Selfie, und dann hast du so viel Zeit am Handy, wie du selbst eingestellt hast.
Die Sperre selbst kommt erst mit Apples Erlaubnis. Bis dahin zählt die App die Zeit nur mit.

Zielgruppe: 18 bis 25, neu in der Stadt, Start in Wien und Graz. Mindestalter 18.

## Die vier Tabs

| Tab | Inhalt |
| --- | --- |
| Feed | Fotos von Freunden oder einer Gruppe, 24 Stunden lang. Am Ende steht „Das war's für heute.“ |
| Karte | Die eigenen Fotos an ihrem Ort, dazu die Orte von Freunden, die das erlauben |
| Heute | Wochenring, drei Quests, Glocke, Profilbild (führt zum Profil) |
| Events | Diese Woche, höchstens fünf, nach Interessen. Nur in Städten mit mindestens zwei Kalendern |

## Regeln für Quests

- **Karten:** eine für alle in der Stadt, eine nach Interessen, eine mutigere (`openness`). Dazu eine für daheim, wenn das
  Wetter schlecht ist oder jemand daheim bleibt, und eine mit Freunden, wenn wirklich jemand in der Nähe ist.
- **Mit Freunden:** nur wenn beide es eingeschaltet haben, befreundet sind und in den letzten 3 Stunden höchstens 3 km
  auseinander waren. Mit „Geht heute nicht“ ist sie weg, ohne Nachteil.
- **Höchstens zwei am Tag** geben Zeit (`complete_choice`, `complete_event`).
- **Weg von zu Hause:** 300 m, das Handy prüft es selbst (`src/lib/home.ts`). Der Server erfährt nur ja oder nein.
- **Daheim bleiben:** dreimal im Monat (`quests.sick_days_per_month`).
- **Freie Tage:** 7 minus Wochenziel. Zeit ohne Quest. Montag beginnt alles neu.
- **Events:** Foto vor Ort, Zeit ab dem Ende des Events bis zum nächsten Abend.
- **Wetter:** `src/lib/weather.ts`, MET Norway, nur Koordinaten der Stadtmitte.

## Gruppen

Private Gruppen kann jeder machen, man kommt mit einem Code hinein. Stadtgruppen legen wir an, dort kann jeder beitreten.
Bei jedem Foto wählt man, ob Freunde und welche Gruppen es sehen. Melden und Blockieren gilt auch in Gruppen.

## Kamera

`src/components/ProofCamera.tsx`: zwei Finger zum Zoomen, Knöpfe 0,5× (wenn das Handy es kann), 1× und 2×, Blitz aus, automatisch
oder an, beim Selfie leuchtet der Bildschirm, Selbstauslöser mit 3 Sekunden.

## Onboarding

Geburtstag, Stadt, Name und Benutzername, Interessen, Zeit und Wochenziel, Sperre, Orte teilen, Einladungscode, Zustimmung.
Danach die kurze Erklärung (`src/app/tour.tsx`).

## Design

Schwarz als Standard, Waldgrün als Akzent, keine Verläufe, keine Emojis, Lucide-Icons. Farben nur über `useColors` und
`makeStyles`. Seiten scrollen nur, wenn sie Listen sind.

## Sicherheit

Jede Tabelle hat Row Level Security. Die neuen Tabellen sind ganz gesperrt, die App benutzt nur Datenbank-Funktionen.
Fotos liegen in einem privaten Speicher und kommen über Links, die ablaufen.
