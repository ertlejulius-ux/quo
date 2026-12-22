# Weg zur ersten TestFlight-Version (MVP)

Stand: Dezember 2026. Ziel: eine Version, die 20 bis 100 Leute aus Freundeskreis und Uni über TestFlight testen.

## MVP-Umfang (eingefroren)

Drin: Anmelden (Apple, Google, E-Mail-Code), Onboarding ab 18, Quest des Tages mit Foto-Paar und Ortsprüfung, Würfel-Alternative, Streak und Woche, Freunde und Feed (nur Freunde), Kommentare, Melden und Blockieren, Karte mit eigenen Orten (Freunde nur mit Zustimmung), Events (wenn Flag an), Profil, Einstellungen, Konto löschen, Admin-Bereich.

Aus (Flags): Stories, Selfie-Antworten, Emoji-Reaktionen, Quest-Ideen, Rätsel, XP-Shop, weitere Städte, Erinnerungen.

Regel bis zum Test: keine neuen Funktionen, nur Fehler beheben.

## Was im Code erledigt ist

- Bundle-ID `at.tagesquest.app`, Version 1.0.0, Build-Nummer zählt EAS automatisch hoch.
- Sign in with Apple ist eingebaut (Pflicht, weil es Google-Login gibt).
- Konto löschen in den Einstellungen (Pflicht bei Apple).
- Melden, Blockieren, Moderation im Admin (Pflicht für Apps mit Nutzerfotos).
- Berechtigungstexte auf Deutsch und passend zu dem, was die App wirklich tut.
- Keine Verschlüsselung außer HTTPS (`usesNonExemptEncryption: false`).

## Was noch fehlt (Blocker)

| # | Aufgabe | Wer | Warum |
|---|---|---|---|
| 1 | Apple Developer Program (99 € pro Jahr) | Julius | Ohne kein TestFlight |
| 2 | App in App Store Connect anlegen | Julius | Name, Bundle-ID, Sprache Deutsch |
| 3 | Datenschutzerklärung, Nutzungsbedingungen, Impressum online stellen | Julius + Jurist:in | Pflicht für externe Tester; Entwürfe in `docs/legal/` |
| 4 | Echte Links im Admin unter Konfiguration > `links` eintragen | Julius | Aktuell stehen Platzhalter (example.com) drin |
| 5 | Supabase-Schlüssel als EAS-Umgebungsvariablen | Julius | Sonst startet der Build ohne Backend |
| 6 | Support-E-Mail | Julius | App Store Connect verlangt eine Kontaktadresse |
| 7 | App-Icon final prüfen (1024 × 1024, ohne Transparenz) | Julius | Apple lehnt Icons mit Transparenz ab |
| 8 | Supabase: Auth-Weiterleitungen und Apple-Login für die echte Bundle-ID | Julius | Login muss in der echten App gehen, nicht nur in Expo Go |

## Schritte (in dieser Reihenfolge)

1. `npm install -g eas-cli` und `eas login`
2. `eas init` (verknüpft das Projekt mit Expo)
3. Schlüssel hinterlegen:
   `eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value <URL> --visibility plaintext`
   `eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon key> --visibility sensitive`
4. `npx expo-doctor` (muss ohne Fehler durchlaufen)
5. `eas build --platform ios --profile production` (EAS fragt nach Apple-Login und legt Zertifikate selbst an)
6. `eas submit --platform ios --latest`
7. In App Store Connect > TestFlight: interne Tester (bis 100, ohne Prüfung) einladen.
8. Für externe Tester: Testinformationen und Datenschutz-Link ausfüllen, Beta-Prüfung abwarten (meist 1 bis 2 Tage).

## Testplan für die erste Woche

1. Anmelden mit Apple, Google und E-Mail-Code auf einem echten iPhone.
2. Onboarding mit Geburtsdatum unter 18 (muss blockieren) und über 18.
3. Quest abschließen: Kamera, Selfie, Ort (am Ort und nicht am Ort).
4. Freund hinzufügen, Beitrag im Feed sehen, kommentieren, melden, blockieren.
5. Push-Erinnerung kommt an.
6. Wischen zwischen allen Tabs, Apple-Leiste auf iOS 26.
7. Events: Tag und Kategorie wechseln, merken, Export in den Kalender.
8. Nach der ersten Quest: Frage nach Erinnerungen erscheint genau einmal.
9. Beitrag eines Freundes nach 24 Stunden: weg aus Feed und Profil, beim Besitzer noch da.
10. Konto löschen und neu anmelden.

Bisher wurde die App nie auf einem echten Gerät außerhalb von Expo Go getestet. Die erste TestFlight-Version ist genau dafür da.

## Merkliste: offen, sobald der Name feststeht (Stand 22. Dezember 2026)

Der Reihe nach. Der Test kann auch ohne endgültigen Namen starten. Arbeitstitel ist **Obliko**: So heißt die App auf dem Handy, Bundle-ID und Links bleiben neutral.

1. [ ] Obliko prüfen und als finalen Namen bestätigen (App Store, Marken bei EUIPO und österreichischem Patentamt, Domain, Instagram und TikTok prüfen)
2. [ ] Namen im Projekt ändern: `app.json` (Name, Slug, Scheme, Bundle-ID, Android-Paket), Berechtigungstexte, App-Texte, Einladungslinks, Rechtstexte
3. [x] Neutrale Bundle-ID `at.tagesquest.app` eingestellt. Sie bleibt für immer, der sichtbare Name nicht
4. [ ] Domain kaufen, eigene Kontaktadresse anlegen
5. [ ] E-Mail-Versand von Gmail auf Brevo umstellen (vor dem Test mit Uni-Leuten), danach Abschnitt 4 der Datenschutzerklärung anpassen
6. [ ] Vertrag zur Auftragsverarbeitung (DPA) im Supabase-Dashboard abschließen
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

Die Texte liegen in `docs/legal` (Deutsch und Englisch). Nach einer Änderung `python3 scripts/build-pages.py` ausführen und die Dateien aus `website/pages` in den Ordner `obliko` kopieren. Der DPA mit Supabase muss abgeschlossen sein, weil der Text ihn nennt.
