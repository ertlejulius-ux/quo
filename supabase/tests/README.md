# Datenbank-Tests

`01_flow_test.sql` spielt den ganzen Ablauf mit drei Test-Nutzern durch:
Altersprüfung, Onboarding, Tagesquest, Beweis, Streak, XP, Level, Freunde,
Feed, Reaktionen, Kommentare, Duell, Melden, Blockieren und Konto löschen.
Außerdem prüft er, dass die RLS-Regeln greifen (z. B. sieht niemand fremde
Standorte, und XP lassen sich nicht direkt ändern).

`00_supabase_stub.sql` baut die Teile von Supabase nach, die wir brauchen
(`auth.users`, `auth.uid()`, `storage.objects`), damit die Tests auf einem
normalen lokalen Postgres laufen. **Nie auf dem echten Projekt ausführen.**

## Ausführen

Du brauchst ein lokales Postgres (Version 15 oder neuer):

```bash
PGHOST=localhost PGPORT=5432 PGUSER=postgres ./supabase/tests/run.sh
```

Am Ende muss `ALL TESTS PASSED` stehen. Das Skript legt dafür eine
Wegwerf-Datenbank `quo_test` an.
