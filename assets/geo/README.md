# Bezirke (GeoJSON)

`vienna-districts.json` und `graz-districts.json` sind **Platzhalter**. Sie enthalten
nur den ungefähren Mittelpunkt jedes Bezirks als `Point`. Die App ordnet einen
Standort solange dem **nächstgelegenen Mittelpunkt** zu. Das ist an Bezirksgrenzen
ungenau.

## Echte Grenzen einbauen

1. Offizielle Bezirksgrenzen als GeoJSON herunterladen:
   - Wien: data.gv.at, Datensatz „Bezirksgrenzen Wien“ (Stadt Wien, Open Government Data)
   - Graz: data.gv.at, Datensatz „Bezirksgrenzen Graz“ (Stadt Graz, Open Government Data)
   - Lizenz beachten (meist CC BY 4.0: Quelle in der App unter „Über“ nennen).
2. Für jeden Bezirk ein Feature mit `Polygon` oder `MultiPolygon` anlegen und
   `properties.id` wie bisher setzen (`vienna-01` … `vienna-23`, `graz-01` … `graz-17`).
   Die IDs müssen zur Tabelle `districts` in der Datenbank passen.
3. Datei ersetzen. Mehr ist nicht nötig: `src/lib/geo.ts` erkennt Polygone
   automatisch und nutzt dann die echten Grenzen. Die Karte zeigt sie als Flächen.

Tipp: Mit mapshaper.org die Dateien vereinfachen (z. B. auf 5 %), damit die App klein bleibt.
