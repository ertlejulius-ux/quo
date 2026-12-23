# Was zur App gehört und was nicht

Stand: 23. Dezember 2026. Der Satz dazu: **Erst raus, dann Insta.** Zuerst für Leute, die neu in der Stadt sind.

## Gehört dazu

- Genau drei Quests zur Auswahl, dreimal am Tag würfeln, höchstens zwei am Tag, Foto und Selfie, weg von zu Hause
- Eine eigene Quest, wenn auch nach dem letzten Wurf nichts passt, und ein kurzer Text zum Foto
- Zeit pro Quest, Wochenziel als Ring, freie Tage
- Feed mit Ende, Freunde und Gruppen, Karte mit den eigenen Fotos
- Events: ein Tipp, vier weitere nach Tagen, eine Seite mit allen, „Ich geh hin“ mit Erinnerung, Freunde sehen es nur auf Wunsch
- Eigene Fotos archivieren und löschen
- Apps sperren auf dem iPhone, bis eine Quest gemacht ist, dazu feste Sperrzeiten und „Komplett sperren“
- Den Tag und die Woche als Bild teilen, mit Vorschau
- Eine Seite „Deine Regeln“
- Höchstens eine Erinnerung am Tag, Uhrzeit selbst gewählt, ein Hinweis fünf Minuten vor Schluss und einer vor Events, zu denen man geht
- Erklärung mit Pfeilen direkt in der App

## Ist weg

XP, Level, Rangliste, Duelle, Streak, Eigenschaften, Abzeichen, Stories, Selfie-Antworten, Emoji-Auswahl,
Rätsel, Shop, Quest-Vorschläge, Fotojournal, eigene Events und Kalender-Export.
Der alte Code liegt im Branch `backup/vor-umbau-2026-12-23`. Die Tabellen und Funktionen dafür gibt es in der
Datenbank noch, weil ältere Versionen der App sie benutzen.

## Kommt später

1. Ein Freund kann die Sperre für dich aufmachen.
2. Öffentliche Gruppen, die jeder erstellen kann.

Alles andere erst, wenn die Leute im Test wirklich rausgehen.

## Zahlen (Admin → Zahlen)

| Zahl | Bedeutung | Richtwert |
| --- | --- | --- |
| Wiederkehr Tag 1 / 7 / 30 | Wer nach 1, 7 oder 30 Tagen wieder eine Quest macht | ≥ 40 / 20 / 10 % |
| Quests pro Person | Quests pro aktiver Person und Woche | ≥ 3 |
| Einladungen pro Person | Anmeldungen über Links pro aktiver Person in 30 Tagen | ≥ 0,5 |
| Meldungen pro 100 Beiträge | Gemeldete Beiträge in 30 Tagen | ≤ 2 |

Die Richtwerte sind Faustregeln. Nach den ersten echten Daten anpassen.
