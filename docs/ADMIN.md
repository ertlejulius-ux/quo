# Admin-Bereich und schnelle Updates

Fast alles in der App lässt sich ändern, ohne eine neue App-Version in die Stores zu bringen:
Texte, Quests, Belohnungen, Funktionen, Banner, Events und Nachrichten an alle.
Das meiste davon geht direkt in der App unter **Einstellungen → Admin**.

---

## 1. Ersten Admin anlegen

Der Admin-Bereich ist nur für Konten sichtbar, die in der Tabelle `admins` stehen.
Den ersten Admin legst du einmal im **SQL-Editor** von Supabase an:

```sql
-- deine User-ID findest du unter Authentication → Users
insert into public.admins (user_id, role) values ('<USER-UUID>', 'admin');
```

Danach die App einmal schließen und neu öffnen. In den Einstellungen erscheint **Admin**.
Weitere Admins oder Moderatoren legst du genauso an.

| Rolle | Darf |
| --- | --- |
| `moderator` | Dashboard ansehen, Meldungen prüfen, Nutzer suchen, sperren und entsperren |
| `admin` | alles: zusätzlich Konfiguration, Feature-Flags, Texte, Quests, Planung, Events, Banner, Push, Abzeichen, Stufen, Audit-Log |

Die Rechte prüft der **Server** (`private.require_staff()` / `private.require_admin()`),
nicht die App. Jede Änderung eines Admins landet im **Audit-Log**.

---

## 2. Die Admin-Werkzeuge

| Bereich | Was du damit machst |
| --- | --- |
| **Dashboard** | Kennzahlen (Nutzer gesamt und neu, aktiv heute, erledigte Quests heute / 7 Tage, offene Meldungen, Einladungen, aktive Streaks, Push-Geräte, Sperren, Retention), Verlauf der letzten 14 Tage, beliebteste Quests |
| **Meldungen** | Gemeldete Beiträge und Kommentare ansehen. *Freigeben* (wieder sichtbar) oder *Entfernen*. Nutzer direkt sperren |
| **Nutzer** | Suche nach Name oder Benutzername, Profil mit XP und Streak, Fotos nur, wenn sie gemeldet wurden. Sperren (mit Grund und Dauer, optional Inhalte entfernen), entsperren. Admins: XP oder Streak-Freezes gutschreiben, Rollen vergeben |
| **Konfiguration** | Alle Zahlen und Einstellungen der App (siehe Abschnitt 4). Werte sind JSON |
| **Feature-Flags** | Funktionen ein- und ausschalten, schrittweise ausrollen (z. B. 10 % der Nutzer), nur für eine Stadt, nur für iOS oder Android, erst ab App-Version X |
| **Banner** | Hinweise oben im Heute-Screen. Stil (Info, Erfolg, Warnung), Zeitraum, Stadt, Plattform, Link, wegklickbar ja/nein, Texte in Deutsch und Englisch |
| **Texte** | Jeden Text der App überschreiben, pro Sprache, ohne Update. Schlüssel wie in `src/i18n/locales/de.json`, z. B. `today.title`. Löschen stellt den Originaltext wieder her |
| **Nachricht an alle** | An alle oder nur an eine Stadt, optional mit Link. Erscheint in der Glocke, aufs Handy wird nichts geschickt |
| **Quests** | Neue Quests anlegen, bearbeiten, deaktivieren. Ort, Radius, Stufe, XP, Stats, Texte in beiden Sprachen |
| **Planung** | Für ein Datum und eine Stadt festlegen, welche Quest alle bekommen („Quest des Tages“) |
| **Live-Events** | **XP-Boosts** (z. B. doppelte XP am Wochenende, nur Graz, nur Brave-Quests) und **Community-Challenges** (gemeinsames Ziel einer Stadt, z. B. 1.000 Quests diese Woche, mit Belohnung) |
| **Abzeichen** | Abzeichen anlegen oder ändern: Bedingung (Quests, Streak, Freunde, Einladungen, Co-op, Stufe …), Schwelle, XP-Belohnung, Icon, Texte |
| **Stufen** | XP und Stats pro Quest-Stufe (Easy, Explore, Social Light, Brave, Boss) |
| **Audit-Log** | Wer hat wann was geändert |

Änderungen kommen bei den Nutzern spätestens nach etwa einer Minute an, wenn sie die App
öffnen oder wieder in den Vordergrund holen (`get_app_bootstrap`).

---

## 3. Feature-Flags

| Flag | Schaltet |
| --- | --- |
| `phone_login` | Login per SMS-Code (kostet pro SMS, Anbieter in Supabase nötig) |
| `invites` | Einladungscodes, Einladungskarte, Belohnungen |
| `share_cards` | Teilen-Karte nach einer Quest und bei Meilensteinen |
| `coop_tags` | Freunde auf einer Quest markieren, Co-op-Bonus |
| `nudges` | Freunde anstupsen, deren Streak in Gefahr ist |
| `leaderboard` | Wöchentliche XP-Rangliste unter Freunden |
| `achievements` | Abzeichen im Profil und nach einer Quest |
| `quest_reroll` | Hauptquest einmal am Tag tauschen |
| `community_challenges` | Stadt-Ziele im Heute-Screen |
| `friend_suggestions` | Freunde von Freunden beim Hinzufügen |
| `push_notifications` | Push-Anmeldung und Versand |
| `notifications_inbox` | Glocke mit Benachrichtigungen in der App |
| `own_events` | Stände und Partys vorschlagen (Freigabe unter Admin → Events) |
| `event_invites` | Freunde oder Gruppen zu Events einladen |
| `out_now` | „Ich bin draußen“ |
| `quest_together` | Quest zu zweit |

Ist ein Flag aus, ist die Funktion in der App ausgeblendet **und** der Server lehnt sie ab.
Das Ausrollen nach Prozent ist pro Nutzer stabil: Wer bei 10 % dabei ist, bleibt bei 20 % dabei.

---

## 4. Wichtige Konfigurationswerte

| Schlüssel | Bedeutung |
| --- | --- |
| `app.min_version` | `{"ios":"1.0.0","android":"1.0.0"}`. Ältere Versionen sehen einen Sperrbildschirm „Bitte aktualisieren“ |
| `app.latest_version` | Neueste Store-Version. Ältere sehen einen Hinweis zum Aktualisieren, können aber weiter spielen |
| `app.store_urls` | Links zu App Store und Google Play (für die beiden Punkte oben) |
| `app.maintenance` | `{"enabled":true,"message":{…}}` sperrt die App mit einer Wartungsmeldung. **Admins** kommen trotzdem rein (Moderatoren nicht) |
| `app.ota_strategy` | `"next_launch"` (Update beim nächsten Start), `"immediate"` (sofort neu laden) oder `"off"` |
| `links` | AGB, Datenschutz, Support, Website. Überschreibt `src/config/links.ts` |
| `quests.courage_tiers` | Welche Stufen es je Mut-Level als Hauptquest gibt |
| `quests.rerolls_per_day` | Wie oft man die Hauptquest tauschen darf |
| `quests.repeat_cooldown_days` | Tage, bis dieselbe Quest wieder bevorzugt kommt |
| `location.max_accuracy_bonus_m` | Wie viele Meter bei schlechtem GPS extra erlaubt sind |
| `streak.max_freezes` | Maximale Anzahl Streak-Freezes |
| `streak.milestones` | Bonus-XP und Freezes für 3, 7, 14, 30, 50, 100, 365 Tage |
| `referral.*` | Belohnungen für Einladen und Eingeladene, Limit pro Monat, Frist für den Code |
| `coop.bonus_xp`, `coop.max_tags` | Co-op-Bonus und wie viele Freunde man markieren darf |
| `nudge.per_day` | Wie viele Freunde man pro Tag anstupsen darf |
| `share.invite_base_url` | Basis für Einladungslinks (siehe Abschnitt 7) |
| `share.hashtag` | Hashtag auf der Teilen-Karte |
| `reminders` | Uhrzeiten der lokalen Erinnerungen (`morning`, `evening`, `evening_enabled`) |
| `feed.page_size` | Beiträge pro Seite im Feed |

---

## 5. Code-Updates ohne Store (OTA mit EAS Update)

JavaScript-Änderungen (Screens, Logik, Design) kannst du in Minuten an alle schicken.

**Einmalig einrichten**

```bash
npx eas-cli login
npx eas-cli init                 # legt das Expo-Projekt an und zeigt die Projekt-ID
npx eas-cli update:configure
```

`eas init` schreibt die Projekt-ID in `app.json` (`extra.eas.projectId`). Alternativ
`EAS_PROJECT_ID` in `.env` und als EAS-Variable setzen. `app.config.ts` setzt damit die Update-URL. Danach einmal neu bauen
(`eas build`), denn nur Builds mit Update-URL können Updates empfangen.

**Update veröffentlichen**

```bash
npm run update:preview    -- --message "Fix: Feed lädt schneller"   # Test-Builds
npm run update:production -- --message "Fix: Feed lädt schneller"   # alle Nutzer
```

Wann Nutzer es bekommen, steuerst du mit `app.ota_strategy` (Abschnitt 4).

**Wann ein Store-Release nötig ist:** bei neuen nativen Paketen, Berechtigungen,
Icon/Splash, Änderungen in `app.json`/`app.config.ts`. Dann die `version` in `app.json`
erhöhen. Die `runtimeVersion` folgt der App-Version, deshalb bekommen alte Builds keine
Updates, die sie nicht ausführen können. Nach dem Release `app.latest_version` und, wenn
nötig, `app.min_version` hochsetzen.

**Fehler im Update?** In der Expo-Konsole das vorige Update erneut veröffentlichen
(`npx eas-cli update:republish`) oder schnell einen Fix nachschieben.

---

## 6. Push-Benachrichtigungen einrichten

**Zurzeit nicht in Benutzung.** Die App meldet sich nur selbst auf dem Handy (tägliche Erinnerung, Events, Sperre).
Die folgenden Schritte braucht es erst, wenn wieder Nachrichten vom Server aufs Handy gehen sollen.

Die App sammelt Benachrichtigungen (Freundschaftsanfragen, Flammen, Kommentare, Anstupser,
Duelle, Abzeichen, Admin-Nachrichten) in der Tabelle `notifications`. Die Edge Function
`push-dispatch` verschickt sie als Push über den Expo-Dienst.

1. Ein zufälliges Geheimnis erzeugen und als Secret speichern:

   ```bash
   openssl rand -hex 32
   npx supabase secrets set PUSH_CRON_SECRET=<das Geheimnis>
   # optional, wenn in Expo „Enhanced Push Security“ an ist:
   npx supabase secrets set EXPO_ACCESS_TOKEN=<Expo-Token>
   ```

2. Function deployen:

   ```bash
   npm run deploy:functions
   ```

3. Im SQL-Editor das Geheimnis in den Vault legen und den Versand jede Minute starten
   (Extensions `pg_cron` und `pg_net` unter *Database → Extensions* aktivieren):

   ```sql
   select vault.create_secret('<das Geheimnis>', 'push_cron_secret');

   select cron.schedule('quo-push-dispatch', '* * * * *', $$
     select net.http_post(
       url := 'https://<PROJECT_REF>.supabase.co/functions/v1/push-dispatch',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets
                           where name = 'push_cron_secret')
       ),
       body := '{}'::jsonb
     );
   $$);
   ```

4. Für iOS braucht der EAS-Build einen Push-Key (fragt `eas build` beim ersten Mal ab).
   Für Android einen FCM-Key in den Expo-Credentials (`npx eas-cli credentials`).

Push-Texte stehen in `supabase/functions/push-dispatch/index.ts`. Ohne Deploy ändern:
im Admin unter **Texte** Schlüssel wie `push.flame.title` oder `push.flame.body` anlegen.

Nutzer wählen in **Einstellungen → Push-Benachrichtigungen**, welche Arten sie bekommen.

---

## 7. Einladungslinks

Jeder Nutzer hat einen Einladungscode. Der Link lautet `share.invite_base_url` + Code.

- `website/invite.html` ist die Seite dazu. Sie liest `?c=CODE`, zeigt den Code und öffnet die App
  über `tagesquest://invite/CODE`. Sie liegt online unter `https://ertlejulius-ux.github.io/obliko/invite.html`
  (Datei in den Ordner `obliko` des Seiten-Repositorys kopieren).
- `share.invite_base_url` steht auf `"https://ertlejulius-ux.github.io/obliko/invite.html?c="`.
- Sobald die App im App Store ist, dort den Store-Link ergänzen.

Wer über einen Link kommt, bekommt den Code automatisch eingetragen. Belohnt wird erst,
wenn der neue Nutzer seine **erste Quest** erledigt hat (Schutz vor Fake-Konten), und
höchstens `referral.max_rewarded_per_month` Mal pro Monat.

---

## 8. Moderation im Alltag

1. Dashboard zeigt offene Meldungen.
2. **Meldungen** öffnen, Inhalt ansehen, *Freigeben* oder *Entfernen*.
3. Bei wiederholten Verstößen den Nutzer sperren (Dauer oder dauerhaft, mit Grund).
   Gesperrte Nutzer sehen einen Sperrbildschirm und können die App nicht mehr nutzen.

Die SQL-Befehle aus `docs/MODERATION.md` funktionieren weiterhin als Notlösung.

---

## 9. Events vom Server

Die Funktion `collect-events` holt Events aus Quellen und speichert sie in der Datenbank. Die Datenbank ruft sie alle
10 Minuten auf, jede Quelle ist ungefähr einmal am Tag dran.

Einmal einrichten:

```bash
npx supabase db push --remote
npx supabase functions deploy collect-events --no-verify-jwt
```

Ticketmaster (freiwillig): Auf developer.ticketmaster.com ein Konto anlegen, den „Consumer Key“ kopieren und im eigenen
Terminal speichern:

```bash
npx supabase secrets set TICKETMASTER_KEY=DEIN_SCHLUESSEL
```

Unter Admin → Events siehst du jede Quelle mit Anzahl und letztem Lauf, kannst sie aus- und einschalten und mit
„Jetzt sammeln“ sofort holen. **Graz-Kalender:** erst einschalten, wenn der Betreiber (MABEAL GmbH) es erlaubt hat.
