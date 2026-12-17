# Release-Checkliste

## 1. Vorher entscheiden

- [ ] **Bundle-ID / Package-Name**: `at.quoapp.quo` ist ein Platzhalter (`app.json`, iOS und Android).
      Nach dem ersten Store-Upload nicht mehr änderbar.
- [ ] **Rechtliche Seiten** online stellen und in `src/config/links.ts` eintragen:
      AGB, Datenschutzerklärung (DSGVO, Supabase als Auftragsverarbeiter, Region Frankfurt), Support-Kontakt.
- [ ] **Bezirksdaten**: Platzhalter in `assets/geo/` durch echte Polygone ersetzen
      (Wien und Graz, Open Government Data, Lizenz CC BY 4.0 → Quelle in der App nennen).
- [ ] **E-Mail-Versand**: eigenen SMTP-Server in Supabase eintragen (der eingebaute ist stark limitiert).

## 2. Konten und Schlüssel

- [ ] Apple Developer Program (99 $/Jahr), Google Play Console (25 $ einmalig)
- [ ] Expo-Konto: `npx eas login`, dann `npx eas init` (trägt die Projekt-ID in `app.json` ein)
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
- [ ] Duell starten und annehmen
- [ ] Karte zeigt eigene Orte und entdeckte Bezirke
- [ ] Erinnerung um 10:00 und abends kommt an; nach erledigter Quest keine Abend-Erinnerung
- [ ] Sprache Deutsch/Englisch, große Systemschrift, VoiceOver/TalkBack, „Bewegung reduzieren“
- [ ] Flugmodus → Fehlermeldung mit „Erneut versuchen“
- [ ] Konto löschen → Login danach unmöglich, Fotos im Storage weg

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

- [ ] Meldungen täglich prüfen (`docs/MODERATION.md`)
- [ ] Supabase: Backups, Nutzungslimits, Logs
- [ ] Neue Quests über `quests` und `quest_translations` ergänzen
