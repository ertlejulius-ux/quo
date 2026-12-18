# Moderation

> **Neu:** Meldungen lassen sich jetzt direkt in der App prüfen: Einstellungen → Admin →
> Meldungen (siehe `docs/ADMIN.md`). Die SQL-Befehle unten bleiben als Notlösung.

Wenn jemand einen Beitrag (Quest-Foto) oder Kommentar meldet, wird er sofort auf
`moderation_status = 'under_review'` gesetzt und ist für Freunde unsichtbar.
Der Ersteller sieht ihn weiter. Gemeldete Nutzer werden nicht automatisch gesperrt.

Für das MVP läuft die Prüfung im **SQL-Editor** von Supabase (dort hat man volle Rechte).
Ziel: offene Meldungen innerhalb von 24 Stunden bearbeiten (Apple und Google verlangen
eine zeitnahe Reaktion bei nutzergenerierten Inhalten).

## Offene Meldungen ansehen

```sql
select r.id, r.created_at, r.target_type, r.target_id, r.reason, r.note,
       rep.username as reported_by
from public.reports r
join public.profiles rep on rep.id = r.reporter_id
where r.status = 'open'
order by r.created_at;
```

## Gemeldeten Beitrag ansehen

```sql
select c.id, p.username, c.quest_date, c.photo_back_path, c.photo_front_path,
       c.moderation_status
from public.quest_completions c
join public.profiles p on p.id = c.user_id
where c.id = '<target_id>';
```

Die Fotos findest du unter *Storage → proofs* mit dem angezeigten Pfad.

## Gemeldeten Kommentar ansehen

```sql
select cm.id, p.username, cm.body, cm.moderation_status
from public.comments cm
join public.profiles p on p.id = cm.user_id
where cm.id = '<target_id>';
```

## Entscheiden

**Ist in Ordnung → wieder sichtbar machen**

```sql
update public.quest_completions set moderation_status = 'visible' where id = '<target_id>';
-- oder: update public.comments set moderation_status = 'visible' where id = '<target_id>';
update public.reports set status = 'dismissed'
where target_id = '<target_id>' and status = 'open';
```

**Verstößt gegen die Regeln → entfernen**

```sql
update public.quest_completions set moderation_status = 'removed' where id = '<target_id>';
-- oder: update public.comments set moderation_status = 'removed' where id = '<target_id>';
update public.reports set status = 'resolved'
where target_id = '<target_id>' and status = 'open';
```

XP und Streak bleiben bei `removed` erhalten. Bei Betrug (z. B. fremdes Foto) kann man die
XP mit einem negativen Eintrag korrigieren:

```sql
insert into public.xp_events (user_id, amount, source)
values ('<user_id>', -25, 'admin');
update public.profiles set xp_total = greatest(0, xp_total - 25) where id = '<user_id>';
```

**Nutzer gemeldet (`target_type = 'user'`)**
Profil prüfen. Bei schweren Verstößen das Konto in *Authentication → Users* sperren
(„Ban user“) oder löschen. Löschen entfernt per Cascade alle Daten. Die Fotos im Storage
danach unter `proofs/<user_id>/` und `avatars/<user_id>/` manuell löschen.

## Später

Ein kleines Admin-Dashboard (z. B. eine Edge Function mit Rollenprüfung) ersetzt diese
SQL-Befehle, sobald die Zahl der Meldungen steigt.
