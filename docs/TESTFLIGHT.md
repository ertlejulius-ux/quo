# TestFlight

Stand: 23. Dezember 2026. Was zur App gehört: `docs/FEATURE_FREEZE.md`.

## Einmal vor dem ersten Build mit Sperre

1. Auf developer.apple.com unter **Identifiers** müssen alle vier da sein und **Family Controls (Distribution)** und
   **App Groups** (`group.at.tagesquest.app`) eingeschaltet haben:
   - `at.tagesquest.app`
   - `at.tagesquest.app.ActivityMonitor`
   - `at.tagesquest.app.ShieldAction`
   - `at.tagesquest.app.ShieldConfiguration`
2. Datenbank: `npx supabase db push --remote`. Vor dem Bestätigen prüfen, dass **Quo** dasteht.
3. Konto löschen: `npx supabase functions deploy delete-account`. Damit dabei auch die Verbindung zu Apple endet, braucht die Funktion
   einen Schlüssel: developer.apple.com → **Keys** → neuer Schlüssel mit **Sign in with Apple** für `at.tagesquest.app`. Dann im Supabase-Dashboard
   (Quo → Edge Functions → Secrets) `APPLE_TEAM_ID`, `APPLE_KEY_ID` und `APPLE_PRIVATE_KEY` (ganzer Inhalt der .p8-Datei) eintragen.
   Ohne die drei wird das Konto trotzdem gelöscht.
4. Die neuen Rechtstexte online stellen (unten, „Rechtliche Seiten“).

## Build

Der erste Build mit Sperre muss am Mac laufen, weil EAS sich bei Apple anmelden und für die drei Erweiterungen eigene
Profile anlegen muss:

`npx eas-cli@latest build --platform ios --profile production --auto-submit`

`runtimeVersion` ist jetzt `2`. Updates über Expo gehen damit nur an Builds mit Sperre, ältere bekommen sie nicht.

## Hinweis für die Prüfung bei Apple

> Obliko locks apps the user picks (Family Controls, individual authorization) until they have done a small task outdoors.
> To test without going outside: finish sign-up, tap "Skip" on the explanation, open "Your rules" (tap the ring on Today, then "Your rules"), turn on
> "Lock apps" and pick an app. To unlock without a quest, turn the switch off and type the sentence shown.
> The chosen apps never leave the device.

## Auf dem iPhone testen

Sperre (geht nur in der echten App, nicht in Expo Go):

1. Nach der Erklärung: Zuhause festlegen, „Ja, sperr sie“, Zugriff erlauben, zwei Apps auswählen. Am Ende sind beide zu.
2. Gesperrte App öffnen: grüne Seite mit „Okay“ und „Quests ansehen“. Der zweite Knopf schickt eine Mitteilung, die Obliko öffnet.
3. Zeit auf 5 Minuten stellen, Quest machen: Apps sind offen. 5 Minuten benutzen, dann gehen sie zu, auch wenn Obliko geschlossen ist.
4. Nach der Quest eine Stunde lang keine der Apps benutzen: Die Zeit bleibt.
5. Zweite Quest: noch einmal Zeit. Danach nicht mehr.
6. Satz abschreiben, bis Mitternacht öffnen. Am nächsten Morgen sind die Apps wieder zu.
7. Eine App dazunehmen geht sofort, eine herausnehmen nur mit dem Satz.
8. Zugriff in den iPhone-Einstellungen entziehen: Heute zeigt einen Hinweis.
9. Handy neu starten: Die Sperre bleibt.
10. Flugmodus und Obliko neu starten: Hinweis und „Gesperrte Apps öffnen“.
11. Abmelden und App löschen: Alle Apps sind offen.
12. Event mit Foto: Zeit kommt erst nach dem Ende.
13. Erklärung: Der Pfeil muss bei Feed, Karte und Events genau auf das Symbol in Apples Leiste zeigen.
14. Quest im Flugmodus fertig machen: Apps gehen sofort auf. Obliko schließen, Flugmodus aus, Obliko öffnen: Die Fotos kommen an.
15. Fünf Minuten vor Schluss kommt eine Mitteilung, auch wenn Obliko geschlossen ist.
16. Zeit offen haben, dann die Zeit pro Quest auf 0 stellen und speichern: Die Apps gehen sofort zu.
17. „Komplett sperren“ bis morgen, Quest machen: Die Apps bleiben zu. Mit dem Satz beenden: Die Zeit von der Quest gilt.
18. Feste Sperrzeit in einer Viertelstunde anfangen lassen, vorher Zeit holen: Die Apps gehen zu, danach mit den übrigen Minuten wieder auf.
19. Karte, „Freunde“: Alle Orte sind zu sehen. Herauszoomen geht bis ganz Europa.
20. Zuhause auf der Karte verschieben und speichern. Zu nah dran: Die Quest zählt nicht.
21. Heute: Auf eine Zeile tippen, sie tauscht mit der großen Quest. Dreimal würfeln, danach geht es erst morgen wieder. Keine Quest steht doppelt da.
22. Eigenes Foto archivieren, im Profil unter „Archiv“ zurückholen, dann ein anderes löschen. Die Zeit und der Wochenring bleiben gleich.
23. Event mit „Ich geh hin“: Es steht oben, die Mitteilung kommt zwei Stunden vorher. Mit „Freunden zeigen“ sieht es ein zweites Konto, das befreundet ist.
24. Quest fertig, „Teilen“: Look, Farbe und Selfie ändern, dann in Instagram als Story öffnen. Das Bild sieht genauso aus wie die Vorschau und ist scharf. Dasselbe mit „Deine Woche“.
25. Dreimal würfeln, dann „Eigene Quest“: aufschreiben, starten, abbrechen. Sie steht groß auf Heute und lässt sich ändern. Danach fertig machen.
26. Nach den Fotos auf die blasse Frage tippen und schreiben: Die Tastatur verdeckt das Feld nicht, „Fertig“ auf der Tastatur schließt sie. Im Feed steht der Text unter dem Foto.
27. Als Admin im Admin-Bereich „Wie ein normaler Nutzer“ einschalten: Neben dem Würfel steht wieder „noch 3×“, daheim zählt keine Quest für draußen.
28. Feed mit einem Konto, das Freunde von Freunden hat: Oben steht „Kennst du die?“. Hinzufügen und mit dem Kreuz ausblenden.
29. Quest und Event am selben Tag: Die Apps bleiben zur festen Sperrzeit zu, und die Minuten werden nur einmal abgezogen.
30. Flugmodus, App ganz schließen und neu öffnen: „Heute“ ist da, eine Quest geht durch, die Gruppen sind noch ausgewählt.
31. „Genauer Standort“ am iPhone ausschalten und eine Quest draußen starten: Die App sagt, was zu tun ist. Wieder einschalten.
32. Bei einem Event zum ersten Mal „Ich geh hin“: Mitteilungen erlauben, die Erinnerung kommt trotzdem.
33. Tastatur bei „Gruppen“, „Freunde einladen“ und beim Satz zum Entsperren: Das Feld bleibt sichtbar, auch auf einem kleinen iPhone.
34. Einladungslink an ein zweites Handy schicken: Die Seite zeigt den Code, „In der App öffnen“ geht.
35. Anfrage bekommen: Name antippen, dort geht Melden und Blockieren. Abmelden auf den Seiten der Anmeldung.

Rest: Anmelden mit Apple, Google und E-Mail-Code, unter 18 wird blockiert, Kamera mit Zoom und Blitz, Quest daheim wird
abgelehnt, Feed mit Freunden und Gruppen, Melden und Blockieren, Beitrag nach 24 Stunden weg, Konto löschen.

Neu seit 25. Dezember 2026:

1. Kommentar schreiben: Das Feld bleibt über der Tastatur. Eigenen Kommentar bearbeiten.
2. „Heute“: Alle Quests sind ohne Scrollen zu sehen.
3. Zwei Handys, befreundet: zu einem Event einladen, zusagen, Antwort prüfen.
4. „Ich bin draußen“ einschalten: Das andere Handy sieht es im Feed. Beenden.
5. Quest zu zweit: einladen, zusagen, beide machen Fotos, im Feed stehen sie nebeneinander.
6. Stand eintragen, im Admin-Bereich freigeben.

## Merkliste: offen, sobald der Name feststeht (Stand 22. Dezember 2026)

Der Reihe nach. Der Test kann auch ohne endgültigen Namen starten. Arbeitstitel ist **Obliko**: So heißt die App auf dem Handy, Bundle-ID und Links bleiben neutral.

1. [ ] Obliko prüfen und als finalen Namen bestätigen (App Store, Marken bei EUIPO und österreichischem Patentamt, Domain, Instagram und TikTok prüfen)
2. [ ] Namen im Projekt ändern: `app.json` (Name, Slug, Scheme, Bundle-ID, Android-Paket), Berechtigungstexte, App-Texte, Einladungslinks, Rechtstexte
3. [x] Neutrale Bundle-ID `at.tagesquest.app` eingestellt. Sie bleibt für immer, der sichtbare Name nicht
4. [ ] Domain kaufen, eigene Kontaktadresse anlegen
5. [ ] E-Mail-Versand von Gmail auf Brevo umstellen (vor dem Test mit Uni-Leuten), danach Abschnitt 4 der Datenschutzerklärung anpassen
6. [x] Vertrag zur Auftragsverarbeitung (DPA) mit Supabase abgeschlossen
7. [ ] Aufbewahrung der Backups in Supabase prüfen (im Text stehen 7 Tage, das ist eine Annahme)
8. [ ] Rechtstexte prüfen lassen, Entwurfs-Hinweise entfernen, online stellen, Links im Admin unter Konfiguration > `links` eintragen
9. [ ] Klären, welche Adresse öffentlich stehen muss (WKO Gründerservice)
10. [ ] Apple Developer Program abschließen
11. [ ] Supabase: Weiterleitungen, Apple- und Google-Login für die endgültige Bundle-ID
12. [ ] `npx supabase db push --remote` (Projekt "Quo"), dann Build und Upload wie oben

Noch zu entscheiden oder zu klären:

- [ ] Quest-Fotos nach 30 Tagen automatisch löschen? (ja oder nein)
- [ ] Admin-Testmodus für @julius ging nicht, Ergebnis der SQL-Abfrage fehlt noch
- [ ] Vor dem öffentlichen Start: Gesperrte können sich nach dem Löschen des Kontos neu anmelden

## Rechtliche Seiten

Online: https://ertlejulius-ux.github.io/obliko/ (Repository `ertlejulius-ux.github.io`, Ordner `obliko`).

Die Texte liegen in `docs/legal` (Deutsch und Englisch). Nach einer Änderung `python3 scripts/build-pages.py` ausführen und die Dateien aus `website/pages` in den Ordner `obliko` kopieren. Der DPA mit Supabase, den der Text nennt, ist abgeschlossen.
