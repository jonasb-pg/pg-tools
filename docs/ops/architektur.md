# Ops Tool 2: Architektur

Stand 03.12.2026, Version 2.0.0. Kernteam-Tool eingespielt und bereitgestellt (Version 2, 03.12.2026 21:15). Ops Team eingespielt und bereitgestellt (Version 1, 03.12.2026 21:41). Personen und Standardwoche am 03.12.2026 aus dem alten Sheet OPS PLANUNG übernommen.

- Projekt «Ops Tool»: Script-ID `1gMnUdX46IAmRzn6-VeDny485LGr0Y9Kn9mqUmfxJKGaTSa5vOwrlBJi8`
- Projekt «Ops Team»: Script-ID `1UyP8NIkqNYmux6Ay4IFa8MQtWWbkemHptg-tYaCu08UyhVpJ2r4pIQ5B`
- Datenbank «OPS TOOL DB»: `1U0YRy8njvpmeOqhx59FFHuK6_XU73st1RI6YCvhS0Bc`
- Rules, Infos, Links und Kontakt am 03.12.2026 aus «Rahmenbedingung & Rules» und «Zugänge und Logins» übernommen.

## Überblick

| Teil | Wo | Zweck |
|---|---|---|
| Mockup | `docs/ops/ops-tool-mockup.html` | Die eine Quelle für Aussehen und Bedienung, mit Beispieldaten im Browser |
| Bau-Skript | `tools/ops_bauen.py` | Erzeugt aus dem Mockup die zwei Oberflächen und tauscht nur die Datenschicht aus |
| Kernteam | `apps/ops/` (Projekt «Ops Tool») | Zugriff nur für Pretty-Good-Konten, liest und schreibt alles |
| Ops Team | `apps/ops-team/` (Projekt «Ops Team») | Öffentlicher Link, Anmeldung mit Name und PIN, schreibt nur Eigenes |
| Datenbank | Sheet «OPS TOOL DB» | Ein Tab pro Sammlung, alles als Text. ID in der Script-Eigenschaft `DB_ID` |

Änderungen an der Oberfläche: im Mockup ändern, `python3 tools/ops_bauen.py` laufen lassen, beide `Index.html` einspielen.

## Datenbank

Tabs: PERSONEN, STANDORTE, SCHICHTEN, STANDARDWOCHE, PLAN, ABWESENHEITEN, TASKS, ZUTEILUNG, ERLEDIGT, ANFRAGEN, NEUE INFOS, INFOS, LINKS, KONTAKT, RULES, STUNDEN, BEZAHLT, EINSTELLUNGEN, LOG.
Dazu pro Monat ein Tab «STUNDEN JJJJ-MM» zum Nachschauen. Er wird bei jeder Änderung der Stunden neu geschrieben.
Fotos zu «Neue Infos» liegen im Drive-Ordner «OPS TOOL Fotos»; in der Datenbank steht nur `drive:<ID>`.

## Schreiben

- Kernteam: Das Tool schickt jede geänderte Sammlung ganz. Der Server führt pro Sammlung eine Versionsnummer. Stimmt sie nicht mehr, wird nichts geschrieben und das Tool lädt neu.
- Ops Team: Das Tool schickt nur Eigenes (Stunden, offene Anfragen, eigene Aufgaben, Haken). Der Server prüft jede Zeile: Person erzwungen, bezahlte Monate unverändert, kein Datum in der Zukunft, keine Überschneidung, Entschiedenes bleibt.
- Jeder Schreibvorgang läuft unter einer Sperre. Team-Schreiben zählt die Version hoch, damit das Kernteam mit altem Stand nichts überschreibt.

## Zugriff

- Kernteam: Bereitstellung nur für die Domain, zusätzlich Prüfung der Mail-Adresse auf dem Server.
- Ops Team: PIN pro Person (PERSONEN), nach fünf Fehlversuchen 15 Minuten Sperre. Nach der Anmeldung gilt ein Token 180 Tage auf dem Gerät. Die Team-Sicht enthält keine PINs, keine Löhne, keine fremden Stunden und keine fremden Dokument-Links.

## Tests

- `TZ=Europe/Zurich node tests/t_ops2.js`: Server in der Schein-Umgebung.
- `TZ=Europe/Zurich node tests/t_ops2_ui.js`: echte Oberflächen gegen den echten Server-Code, Kernteam und Ops Team durchgehend.

## Einspielen (nur mit Go von Jonas)

1. Projekt «Ops Tool»: `Code.gs`, `Index.html`, `appsscript.json` aus `apps/ops`. `einrichten()` einmal im Editor ausführen (legt «OPS TOOL DB» an).
2. Projekt «Ops Team»: `Code.gs` aus `apps/ops`, übrige Dateien aus `apps/ops-team`, `DB_ID` in den Script-Eigenschaften setzen.
3. Personen, PINs, Löhne, Standardwoche, Infos und Rules im Kernteam-Tool eintragen.
