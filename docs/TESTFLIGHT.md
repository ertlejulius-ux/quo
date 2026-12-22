# Weg zur ersten TestFlight-Version (MVP)

Stand: Dezember 2026. Ziel: eine Version, die 20 bis 100 Leute aus Freundeskreis und Uni über TestFlight testen.

## MVP-Umfang (eingefroren)

Drin: Anmelden (Apple, Google, E-Mail-Code), Onboarding ab 18, Quest des Tages mit Foto-Paar und Ortsprüfung, Würfel-Alternative, Streak und Woche, Freunde und Feed (nur Freunde), Kommentare, Melden und Blockieren, Karte mit eigenen Orten (Freunde nur mit Zustimmung), Events (wenn Flag an), Profil, Einstellungen, Konto löschen, Admin-Bereich.

Aus (Flags): Stories, Selfie-Antworten, Emoji-Reaktionen, Quest-Ideen, Rätsel, XP-Shop, weitere Städte, Erinnerungen.

Regel bis zum Test: keine neuen Funktionen, nur Fehler beheben.

## Was im Code erledigt ist

- Bundle-ID `at.quoapp.quo`, Version 1.0.0, Build-Nummer zählt EAS automatisch hoch.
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
7. Events: merken, eigenes Event, Vorschlag, Freigabe im Admin, Export in den Kalender.
8. Konto löschen und neu anmelden.

Bisher wurde die App nie auf einem echten Gerät außerhalb von Expo Go getestet. Die erste TestFlight-Version ist genau dafür da.
