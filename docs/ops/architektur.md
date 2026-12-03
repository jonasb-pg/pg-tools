# Ops Tool: Architektur

Stand 03.12.2026, Version 1.1.0. Auftrag Jonas B. 03.12.2026: die Ops Planung als Tool zeigen statt als Sheet, Stufe 1 (anzeigen) und Stufe 2 (Änderungen erfassen). Die Standardwoche bleibt im Sheet.

## Grundsatz

| Thema | Entscheid |
|---|---|
| Datenbasis | Sheet «OPS PLANUNG» (`1_ZQ5Pukprq9G8uXo4D3ip6_tlwuizQVkE_ASsMgdQkk`). Das Sheet rechnet weiter selbst. |
| Script | Eigenes Apps-Script-Projekt, nicht ans Sheet gebunden (Regel «kein Script im Sheet»). Öffnet das Sheet über die ID. |
| Lesen | Fertiger Plan aus `BERECHNUNG!H:M` (Datum, Schicht, Wer, Aufgaben, Spezial, Fehlt). Das Tool rechnet den Plan nicht nach. |
| Schreiben | Nur `ÄNDERUNGEN` (A:E Fehltage, G:K Ersatz & Zusatz), `WÜNSCHE`, `TOOL LOG`. Spalte M (Hilfsspalte) wird nie angefasst. |
| Nur im Sheet | STANDARDWOCHE, KALENDER (inkl. Spezial), STAMMDATEN, CHECK-IN, LINKS, INFOS, TOOL. |

## Neue Tabs im Sheet

| Tab | Inhalt | Wer füllt |
|---|---|---|
| WÜNSCHE | Frei- und Ferienwünsche: ID, Person, Art, Von, Bis, Halber Tag, Bemerkung, Status, Entscheid, Antwort | Tool |
| LINKS | Titel, Link, Beschreibung, sichtbar für Alle oder Kernteam | Kernteam im Sheet |
| INFOS | Türcode, WLAN usw.: Titel, Inhalt, verdeckt zeigen, sichtbar für | Kernteam im Sheet. Werte stehen nie im Code oder Repo. |
| TOOL | KERNTEAM (Mail-Adressen), WOCHEN_VORAUS | Kernteam im Sheet |
| TOOL LOG | Zeit, Wer, Aktion, Details zu jedem Schreibvorgang | Tool |

Fehlt ein Tab, legt ihn das Tool beim nächsten Aufruf mit Kopfzeile an.

## Rollen

Die Web-App läuft als Jonas und ist auf die Domain beschränkt. Wer mit einer Mail aus `TOOL › KERNTEAM` angemeldet ist, sieht die Planung. Alle anderen sehen die Team-Ansicht. Jede Schreibfunktion der Planung prüft die Rolle auf dem Server (`nurKern_`). In der Team-Ansicht wählt man seinen Namen selbst; das ist keine Anmeldung, nur eine Markierung. Wünsche laufen darum unter dem gewählten Namen, die Mail wird zusätzlich gespeichert.

## Prüfungen beim Eintragen

| Fall | Verhalten |
|---|---|
| Person oder Schicht nicht in STAMMDATEN, Datum ungültig, Bis vor Von, halber Tag über mehrere Tage | Fehler, nichts wird geschrieben |
| Abwesenheit über 31 Tage (Befund 03.12.2026: Jahr 2027 statt 2026), Von älter als 14 Tage oder mehr als ein Jahr voraus, Überschneidung mit bestehendem Fehltag | Rückfrage, Schreiben erst nach «Ja» |
| Ersatz am Wochenende, doppelter Ersatz, Person an dem Tag ganztägig abwesend (der Kalender würde sie verbergen) | Fehler |
| Ersatz in der Vergangenheit oder ausserhalb der gerechneten Wochen | Rückfrage |
| Löschen | Zeile wird nur geleert, wenn Person und Datum noch stimmen |

Geschrieben wird in die erste freie Zeile des jeweiligen Blocks, unter `LockService`. Lücken im Block bleiben erlaubt.

## Sprache

Deutsch und Englisch umstellbar (Knopf EN/DE, pro Gerät gemerkt). Die Oberfläche übersetzt über ein Wörterbuch im Code, der Server bekommt die Sprache bei jedem Aufruf mit und antwortet in dieser Sprache. Inhalte aus dem Sheet (Schichtnamen, Aufgaben, Spezial, Gründe, Infos, Links) bleiben, wie sie dort stehen. Ins Sheet wird immer deutsch geschrieben (Frei, Ferien, Status).

## Tests

- `TZ=Europe/Zurich node tests/t_ops.js`: Server mit nachgebautem Sheet (Berechnung wie Formel J und M).
- `python3 tests/t_ops_ui.py [Bildordner]`: Oberfläche, Team (Handy) und Planung (Desktop).

## Projekt und Stand

| Thema | Stand 03.12.2026 |
|---|---|
| Apps-Script-Projekt | «Ops Tool», `1gMnUdX46IAmRzn6-VeDny485LGr0Y9Kn9mqUmfxJKGaTSa5vOwrlBJi8`, eigenständig, Zeitzone Zürich |
| Code im Projekt | Version 1.1.0 (Deutsch/Englisch): Code.gs 26433 Zeichen / 2537366520, Index.html 43943 / 289663570 (nach Neuladen des Editors geprüft) |
| Testadresse | `…/macros/s/AKfycbxtjYBuLjHrhmyA8msh330fsNb8AHCYx8NbNp5zHZb6/dev`, läuft erst nach der ersten Bereitstellung als Web-App |
| Tabs im Sheet | WÜNSCHE, LINKS, INFOS, TOOL, TOOL LOG angelegt (Kopfzeilen, TOOL mit Standardwerten) |
| Bereitstellung | Version 1 am 03.12.2026 14:50 (Go Jonas, Autorisierung durch Jonas): ausführen als Jonas, Zugriff «Jeder in Pretty Good». Adressen im Sheet «Tools», Zeile Ops Tool. Die Adresse braucht den Domain-Pfad `/a/macros/pretty-good.ch/s/…`, ohne ihn meldet Google «Datei kann nicht geöffnet werden». |
| Am echten Sheet geprüft | 03.12.2026 über /dev, nur Lesen: KW 49 stimmt mit dem Tab KALENDER überein (HQ Mo und Fr offen, 3 offene Schichten ab heute), Neue Infos aus CHECK-IN erscheinen, Planung für Jonas' Konto. Laden dauert 5 bis 9 Sekunden. Schreiben am echten Sheet noch nicht geprüft. |

## Offen

- Entscheid Jonas offen: Team-Link als eigenes, öffentliches Projekt (mit Team-Code, ohne Zugangsdaten oder ganz offen). Bis dahin ein Projekt für beide Ansichten, Zugriff Domain.

- Spezial pro Tag und Schicht wird weiter im Tab KALENDER eingetragen.
- Keine Benachrichtigung bei neuen Wünschen; die Planung zeigt einen Zähler.
