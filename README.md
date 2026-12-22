# App (noch ohne Namen)

Jeden Tag eine kleine Quest in deiner Stadt (Wien oder Graz). Du beweist sie mit
einem Live-Foto und einem Standort-Check, hältst deinen Streak, sammelst XP und
misst dich in wöchentlichen Duellen mit Freunden.

Expo (SDK 58) · TypeScript · Expo Router · Supabase · React Query · zustand · i18next

**Wachstum:** Einladungscodes mit Belohnung, Teilen-Karten, Freunde auf Quests markieren
(Co-op-Bonus), Freunde anstupsen, wöchentliche Rangliste, Abzeichen, Streak-Freezes und
Meilensteine, Community-Challenges pro Stadt, XP-Boosts, Benachrichtigungen mit Push.

**Admin:** Dashboard, Moderation, Nutzerverwaltung, Quests und Quest-Planung, Live-Events,
Banner, Push an alle, Feature-Flags mit Rollout, Konfiguration, Texte ohne Update ändern,
Abzeichen, Stufen, Audit-Log, Wartungsmodus, Zwangs-Update und OTA-Updates.
Alles dazu in **[`docs/ADMIN.md`](docs/ADMIN.md)**.

---

## Ordnerstruktur

| Ordner | Inhalt |
| --- | --- |
| `src/app` | Alle Screens. Jede Datei ist eine Route (Expo Router). `(auth)`, `(onboarding)` und `(tabs)` sind Gruppen, die je nach Login-Status freigeschaltet werden. |
| `src/components` | Wiederverwendbare Bausteine (Button, Card, QuestCard, FeedCard …). |
| `src/theme` | Farben, Abstände, Schriften, Animationen. Keine Farbe steht direkt in einem Screen. |
| `src/i18n` | Übersetzungen (`locales/de.json`, `locales/en.json`) und Datums-/Zahlenformat. |
| `src/api` | Alle Aufrufe an Supabase (RPCs, Storage). |
| `src/hooks` | React-Query-Hooks und kleine Helfer. |
| `src/store` | Lokaler Zustand (Session, Einstellungen, Onboarding-Entwurf). |
| `src/lib` | Supabase-Client, Login, Standort, Benachrichtigungen, Geo-Daten. |
| `supabase/` | Datenbank-Migration, Seed-Quests, Edge Function, SQL-Tests. |
| `assets/` | App-Icon, Splash, Bezirks-Platzhalter (`assets/geo`). |
| `src/app/admin` | Admin-Bereich (nur für Konten in der Tabelle `admins`). |
| `website/` | Demo-Seite und Einladungs-Landingpage (`invite.html`). |
| `docs/` | Admin-Handbuch, Release-Checkliste und Moderation. |

---

## 1. Supabase einrichten

1. Auf [supabase.com](https://supabase.com) ein neues Projekt anlegen, **Region: Central EU (Frankfurt)**.
2. Supabase CLI verbinden und die Datenbank anlegen:

   ```bash
   npx supabase login
   npx supabase link --project-ref <DEINE_PROJECT_REF>
   npx supabase db push                       # legt Tabellen, RLS, Funktionen, Storage an
   psql "<CONNECTION_STRING>" -f supabase/seed.sql   # 20 Start-Quests
   ```

   Den Connection-String findest du unter *Project Settings → Database*.
   Alternativ: Inhalt von `supabase/seed.sql` im SQL-Editor ausführen.

3. Edge Functions deployen (Konto löschen und Push-Versand):

   ```bash
   npm run deploy:functions
   ```

   Für Push zusätzlich ein Geheimnis setzen und den Minuten-Job anlegen, siehe
   `docs/ADMIN.md`, Abschnitt 6.

   Die Function bekommt `SUPABASE_URL` und den Service-Key automatisch von Supabase.
   Der Service-Key kommt **nie** in die App.

4. **Authentication → URL Configuration**
   - Site URL: `tagesquest://`
   - Redirect URLs: `tagesquest://**` und `exp://**` (das zweite nur zum Testen in Expo Go)

5. **Authentication → Providers**
   - **Email**: aktivieren. Unter *Email Templates → Magic Link* muss der Code drinstehen,
     z. B. `Dein Code: {{ .Token }}`. Die App fragt einen 6-stelligen Code ab, keinen Link.
   - **Apple**: Services-ID, Team-ID, Key-ID und Key aus dem Apple-Developer-Konto eintragen.
     Bei *Client IDs* die Bundle-ID (`at.tagesquest.app`) eintragen. Zum Testen in Expo Go
     zusätzlich `host.exp.Exponent`.
   - **Google**: OAuth-Client (Typ *Web application*) in der Google Cloud Console anlegen,
     Client-ID und Secret eintragen. Als Redirect-URI in Google die Callback-URL von Supabase
     angeben (steht im Provider-Formular).
   - **Phone** (optional, kostet Geld pro SMS): Twilio o. ä. eintragen und in der App
     `EXPO_PUBLIC_FEATURE_PHONE_LOGIN=true` setzen. Ohne Flag ist der Knopf ausgeblendet.

## 2. App starten

```bash
npm install
cp .env.example .env    # URL und anon-Key aus Project Settings → API eintragen
npx expo start
```

`.env` braucht nur:

```
EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon / publishable key>
EXPO_PUBLIC_FEATURE_PHONE_LOGIN=false
```

Dann mit **Expo Go** (SDK 58) den QR-Code scannen.

**Hinweise zu Expo Go**
- Die Karte nutzt auf iOS Apple Maps und läuft sofort. Auf Android braucht ein eigener Build
  einen Google-Maps-Key (`GOOGLE_MAPS_ANDROID_API_KEY`, siehe `app.config.ts`).
- Benachrichtigungen sind lokal geplant (10:00 und 19:00 Uhr) und funktionieren in Expo Go.
- Google-Login öffnet den Browser und kommt über `exp://…` zurück. Dafür muss `exp://**`
  als Redirect-URL eingetragen sein.

**Ersten Admin anlegen** (im SQL-Editor, User-ID aus *Authentication → Users*):

```sql
insert into public.admins (user_id, role) values ('<USER-UUID>', 'admin');
```

## 3. Prüfen

```bash
npm run check      # TypeScript + ESLint
npm run test:db    # SQL-Tests gegen ein lokales Postgres (siehe supabase/tests/README.md)
```

`test:db` spielt den ganzen Ablauf durch: Altersprüfung, Onboarding, Quests, Streak, XP,
Freunde, Feed, Duelle, Melden, Blockieren, Konto löschen und die RLS-Regeln.

---

## Wie es funktioniert

**Quests.** `get_today()` teilt jedem Nutzer pro Tag eine Haupt- und eine Easy-Quest zu
(Zeitzone Europe/Vienna, der Tag wechselt um Mitternacht Wiener Zeit). Welche Stufen als
Hauptquest kommen, hängt vom Mut-Level ab. Die Boss-Quest gilt eine Woche.

| Stufe | XP |
| --- | --- |
| Easy | 10 |
| Explore | 25 |
| Social Light | 40 |
| Brave | 75 |
| Boss (wöchentlich) | 200 |

**Beweis.** Rückkamera, dann Frontkamera, dann Standort. Die Fotos werden verkleinert und in
den privaten Bucket `proofs/<user-id>/…` geladen. `complete_quest()` prüft auf dem Server,
ob die Dateien existieren, ob der Ort im Radius liegt, vergibt XP und rechnet den Streak.
Der genaue Standort wird **nicht** gespeichert. Für die eigene Karte bleibt nur ein auf
etwa 100 m gerundeter Punkt, den nur du selbst sehen kannst.

**Sicherheit.** RLS auf jeder Tabelle. XP, Streak und Stats können vom Client nicht
geschrieben werden, nur über die Server-Funktionen. Fotos sind nur für dich und deine
Freunde lesbar (signierte URLs, 1 Stunde gültig). Gemeldete Inhalte sind sofort
ausgeblendet, bis sie geprüft wurden (siehe `docs/MODERATION.md`).

**Sprachen.** Texte in `src/i18n/locales/<sprache>.json`, Quest-Texte in der Tabelle
`quest_translations`. Neue Sprache: JSON-Datei kopieren, übersetzen, in `src/i18n/index.ts`
eintragen und Quest-Übersetzungen als Zeilen in `quest_translations` ergänzen.
Fehlt eine Übersetzung, wird Englisch und dann Deutsch verwendet.

**Bezirke.** `assets/geo/*.json` sind Platzhalter (nur Mittelpunkte). Echte Grenzen:
siehe `assets/geo/README.md`.

---

## Offene Platzhalter vor dem Release

Siehe `docs/RELEASE_CHECKLIST.md`. Kurz:
- Bundle-ID `at.tagesquest.app` festlegen
- AGB, Datenschutz und Support-Links in `src/config/links.ts`
- echte Bezirks-Polygone
- Google-Maps-Key für Android
- Einladungs-Landingpage hosten und `share.invite_base_url` setzen
- EAS-Projekt-ID (`EAS_PROJECT_ID`) für OTA-Updates

## Schnelle Updates

| Was | Wie |
| --- | --- |
| Zahlen, Belohnungen, Texte, Quests, Banner, Events, Funktionen | im Admin-Bereich der App, sofort |
| JavaScript-Code | `npm run update:production -- --message "..."` (EAS Update, ohne Store) |
| Native Änderungen | neuer Store-Build, danach `app.min_version` / `app.latest_version` setzen |
