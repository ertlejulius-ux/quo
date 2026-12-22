# Release-Checkliste

## 1. Vorher entscheiden

- [ ] **Bundle-ID / Package-Name**: `at.tagesquest.app` (neutral) (`app.json`, iOS und Android).
      Nach dem ersten Store-Upload nicht mehr änderbar.
- [ ] **Rechtliche Seiten** online stellen und eintragen (Admin → Konfiguration → `links`,
      Fallback in `src/config/links.ts`):
      AGB, Datenschutzerklärung (DSGVO, Supabase als Auftragsverarbeiter, Region Frankfurt), Support-Kontakt.
- [ ] **Bezirksdaten**: Platzhalter in `assets/geo/` durch echte Polygone ersetzen
      (Wien und Graz, Open Government Data, Lizenz CC BY 4.0 → Quelle in der App nennen).
- [ ] **Einladungsseite** `website/invite.html` hosten, `STORE`-Links darin anpassen und
      `share.invite_base_url` in der Konfiguration setzen
- [ ] **Store-Links** in `app.store_urls` eintragen (für Update-Hinweis und Zwangs-Update)
- [ ] **E-Mail-Versand**: eigenen SMTP-Server in Supabase eintragen (der eingebaute ist stark limitiert).

## 2. Konten und Schlüssel

- [ ] Apple Developer Program (99 $/Jahr), Google Play Console (25 $ einmalig)
- [ ] Expo-Konto: `npx eas-cli login`, dann `npx eas-cli init`. Die Projekt-ID als
      `EAS_PROJECT_ID` in `.env` und als EAS-Variable eintragen (sonst keine OTA-Updates)
- [ ] Push: `PUSH_CRON_SECRET` setzen, `npm run deploy:functions`, Minuten-Job anlegen
      (`docs/ADMIN.md`, Abschnitt 6); iOS-Push-Key und Android-FCM-Key in den EAS-Credentials
- [ ] Ersten Admin anlegen (`docs/ADMIN.md`, Abschnitt 1)
- [ ] Sign in with Apple in Supabase mit der echten Bundle-ID konfiguriert
- [ ] Google-OAuth-Client in Supabase konfiguriert
- [ ] Android-Google-Maps-Key als EAS-Secret:
      `npx eas env:create --name GOOGLE_MAPS_ANDROID_API_KEY --value <key> --environment production`
- [ ] `EXPO_PUBLIC_SUPABASE_URL` und `EXPO_PUBLIC_SUPABASE_ANON_KEY` als EAS-Umgebungsvariablen
      (Production). **Kein Service-Key.**

## 3. Bauen

```bash
npx expo-doctor                                   # lokal, mit Internet: muss alles grün sein
npm run check
npx eas build --profile preview --platform android   # APK zum Testen auf echten Geräten
npx eas build --profile production --platform all
npx eas submit --profile production --platform ios
npx eas submit --profile production --platform android
```

## 4. Auf echten Geräten testen (iOS und Android)

- [ ] Login mit Apple, Google und E-Mail-Code; Abmelden und wieder anmelden
- [ ] Unter 18 → Sperrbildschirm, auch nach Neuinstallation
- [ ] Onboarding komplett, Benutzername schon vergeben → Fehlermeldung
- [ ] Quest: Kamera-Erlaubnis verweigern → Hinweis mit Weg in die Einstellungen
- [ ] Quest abschließen (Rück- und Frontfoto, Standort) → XP, Streak, Erfolgsscreen
- [ ] Boss-Quest außerhalb des Radius → klare Fehlermeldung
- [ ] Freund hinzufügen, Feed, Flamme, Kommentar, Melden, Blockieren
- [ ] Karte zeigt eigene Orte; Orte von Freunden nur ungefähr (etwa 500 m) und nach 24 Stunden
- [ ] Erinnerung um 10:00 und abends kommt an; nach erledigter Quest keine Abend-Erinnerung
- [ ] Sprache Deutsch/Englisch, große Systemschrift, VoiceOver/TalkBack, „Bewegung reduzieren“
- [ ] Flugmodus → Fehlermeldung mit „Erneut versuchen“
- [ ] Konto löschen → Login danach unmöglich, Fotos im Storage weg
- [ ] Einladungslink öffnen → App startet mit Code; nach erster Quest bekommen beide XP
- [ ] Freund auf Quest markieren → beide bekommen den Co-op-Bonus
- [ ] Anstupsen, Flamme, Kommentar → Push kommt an, Tippen öffnet den richtigen Screen
- [ ] Admin: Banner anlegen, Text überschreiben, Flag ausschalten → nach Neustart sichtbar
- [ ] `app.min_version` höher als die App → Sperrbildschirm „Aktualisieren“; Wartungsmodus testen
- [ ] EAS Update veröffentlichen → kommt beim nächsten Start an

## 5. App Store (iOS)

- [ ] Altersfreigabe: **18+** (Fragebogen: nutzergenerierte Inhalte, Kontakt zu anderen Nutzern)
- [ ] App-Datenschutz („Privacy Nutrition Labels“):
      E-Mail / Telefon (Konto), Name und Benutzername, Fotos (App-Funktion),
      grober Standort (App-Funktion, nicht mit Dritten geteilt, kein Tracking),
      Nutzer-ID. **Kein Tracking.**
- [ ] Sign in with Apple ist angeboten (Pflicht, weil Google-Login vorhanden)
- [ ] Konto löschen in der App (Einstellungen → Konto löschen) ✓
- [ ] Melden und Blockieren vorhanden ✓ (Pflicht bei nutzergenerierten Inhalten, Guideline 1.2)
- [ ] Demo-Konto für das Review-Team (E-Mail-Login, bereits über 18, mit einem Freund)
      und Hinweis, dass Quests vor Ort sind (Screenshots oder Video mitschicken)
- [ ] Screenshots 6,9" und 6,5", Beschreibung DE und EN

## 6. Google Play (Android)

- [ ] Inhaltsbewertung (IARC) ausfüllen, Zielgruppe 18+
- [ ] Datensicherheit („Data Safety“): wie oben, Daten verschlüsselt übertragen,
      Löschung möglich, Link zu einer Web-Seite zum Löschen des Kontos angeben
- [ ] Standort nur im Vordergrund (Hintergrund-Standort ist blockiert) ✓
- [ ] Interner Test → geschlossener Test (bei neuen Konten Pflicht: 12 Tester, 14 Tage) → Produktion

## 7. Nach dem Launch

- [ ] Meldungen täglich prüfen (Admin → Meldungen)
- [ ] Supabase: Backups, Nutzungslimits, Logs
- [ ] Neue Quests im Admin unter Quests anlegen, Events und Boosts planen
- [ ] Dashboard wöchentlich ansehen (Retention, Einladungen, aktive Streaks)
