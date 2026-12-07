# Heilsarmee Tool (Pilot Filiale Bern)

Stand 30.10.2026, Version 1.0.0. Entscheide Jonas B. 29. und 30.10.2026.

## Ablauf Retouren
1. Lot eröffnen: BRO-1, BRO-2 … (Tab «Lots»).
2. EAN scannen, PG-ID oder Name eingeben. Quelle: Tab «Heilsarmee» im Return Tool (nur lesen).
   Gleiche EAN mehrfach: das erste freie Stück. Schon in einem Lot: Warnung, Bestätigung nötig.
3. Neu oder Gebraucht wählen (Pflicht). Der Prozentsatz ist der Rabatt auf den Neupreis (Jonas B. 02.11.2026): Neu 50% Rabatt = 50% vom OVP,
   Gebraucht 75% Rabatt = 25% vom Neupreis (Config RABATT_NEU, RABATT_GEBRAUCHT), auf die nächste Preisstufe gerundet
   (1.9, 2.9, 4.9, 6.9, 9.9, 14.9, 18.9, 24.9, 29.9, 39, 49, 59, dann +10). Preis von Hand überschreibbar.
4. Preis mit der Preis-Gun kleben, Übernehmen (Tab «Stücke», Pos-ID BRO-n/k).
5. Lot abschliessen: Reporting-Tab «BRO-n» mit Kategorie PG, Preisgruppe, Kategorie Brocki, Kassenkategorie, OVP, Brockipreis, Summen.

## Kategorien
Erst beim Reporting (nicht beim Inventarisieren). Reihenfolge: Tab «Kategorien» (gemerkt, von Hand korrigierbar),
Regeln in Kategorien.gs, KI (nur mit Script-Eigenschaft ANTHROPIC_API_KEY), sonst «Prüfen».
Die Regeln erkennen Bubble-Beschreibungen gut, Galaxus-Produktnamen nur zu rund einem Viertel (Test 30.10.2026: 97 von 378).

## Sprache (1.1.0, 02.11.2026)
Oberfläche Deutsch und Englisch, Umschalter DE/EN oben rechts, pro Gerät gemerkt (localStorage «ha.lang»).
Nur Index.html geändert; die bekannten Servermeldungen übersetzt die Oberfläche. Daten und Reporting-Tab im Sheet bleiben deutsch.
Live seit 02.11.2026 13:36 als Bereitstellungs-Version 3 (Rückfall: Version 2).

## Offen
- Reuse: seit 1.5.0 im Tool (siehe unten). Offen bleiben Standardpreisliste der Filiale und Foto-Erkennung.
- Etikettendruck entfällt: Preis-Gun.

## 1.2.0 (02.11.2026)
Prozentsatz = Rabatt. Vorher rechnete das Tool Gebraucht als 75% vom Neupreis (falsch). Config-Zeilen PROZENT_* im Sheet durch RABATT_* ersetzt,
Spalte «Prozent» im Tab «Stücke» heisst «Rabatt». Im Sheet war nur ein Stück erfasst (Neu, unverändert richtig).
Live seit 02.11.2026 14:40 als Bereitstellungs-Version 4 (Rückfall: Version 3).

## Kamera-Scan (02.11.2026)
Knopf «Kamera» neben dem Suchfeld, übernommen aus dem Umpacken-Tool: Live-Bild der Rückkamera, alle 200 ms Strichcode suchen
(BarcodeDetector des Browsers, sonst ZXing 0.21.3 von jsdelivr). Ein Treffer schliesst die Kamera und sucht wie ein Handscanner.
Erlaubt der Google-Rahmen die Live-Kamera nicht: Foto-Kamera des Handys öffnet, das Foto wird gelesen. Nur Index.html geändert.
Live seit 02.11.2026 17:19 als Bereitstellungs-Version 5 «1.2.1 Kamera-Scan» (Rückfall: Version 4).

## 1.3.0 Neupreis nicht verfügbar (03.11.2026)
Von Hand erfassen: zuerst Neupreis eingeben. Ist er nicht auffindbar, Knopf «Neupreis nicht verfügbar»: OVP wird «NA» (auch so im Tab «Stücke»),
der Verkaufspreis wird direkt gewählt: grosse Knöpfe 1.90 / 2.90 / 4.90 / 6.90, darunter ein Dropdown mit allen weiteren Heilsarmee-Stufen.
Nochmals tippen führt zurück zur Neupreis-Eingabe. Nebenbei: Feld «Menge» ragte auf schmalen Handys über den Rand (behoben).
Live seit 03.11.2026 09:26 als Bereitstellungs-Version 6 (Rückfall: Version 5).

## Design Lot-Screen (03.11.2026)
Ein Hauptknopf «Strichcode scannen» oben, darunter «Oder eintippen» mit Suchen im selben Feld. Lot-Zahlen als eine Zeile statt Kasten
(«1 Stück» in Einzahl). Schon vergebene Treffer grau, ohne Lot in Klammern. Trennlinie vor «Im Lot». Ein Handscanner tippt weiter ins Suchfeld.
Live seit 03.11.2026 09:34 als Bereitstellungs-Version 7 (Rückfall: Version 6).

## 1.4.0 Suche in allen Tabs des Return Tools (06.11.2026, live Version 8, 14:36; Rückfall Version 7)
- Jonas B.: «soll alle Tabs durchsuchen, nicht nur Heilsarmee», Herkunfts-Tab muss nicht angezeigt werden.
- Durchsucht werden die Tabs aus Config `RETURN_TABS` (Standard: Heilsarmee, Stationär, Analyse, Online, Berner Brocki, Caritas, Spenden). Keine Archive (verkauft/geliefert), nicht «Scanner» (ohne PG-ID). Fehlt ein Tab oder hat er keine Kopfzeile, wird er übersprungen.
- Reihenfolge: Heilsarmee-Treffer zuerst, dieselbe PG-ID nur einmal. Anzeige, Preisregel und Speichern unverändert; das Return Tool wird weiterhin nur gelesen.
- Tempo: Tab Heilsarmee 60 s im Zwischenspeicher wie bisher; die übrigen Tabs als Kurzform 30 min im Zwischenspeicher (in Stücken je 90 KB). Ohne Treffer wird frisch gelesen, aber höchstens alle 2 Minuten.
- Keine neuen Berechtigungen, kein Auslöser.
- Tests: tests/t_heilsarmee.js (57) und tests/t_heilsarmee_tabs.js (15). Prüfsumme Code.gs vorher 21420 / 1352494533, nachher 24564 / 1606869215 (Editor = Repo).

## 1.4.1 Menge bei jedem Stück (16.11.2026, live Version 9, 09:43, Go Jonas B.; Rückfall Version 8; Index.html 35690 / 2897125031, Editor = Repo)
- Jonas B.: «man sollte die Anzahl der Produkte eingeben können». Bisher gab es das Feld Menge nur bei «Von Hand»; bei Stücken aus dem Return Tool wurde dessen Anzahl fest übernommen.
- Neu: Feld «Menge» mit Minus/Plus auf dem Stück-Screen für jedes Stück, vorbelegt mit der Anzahl aus dem Return Tool bzw. 1, Bereich 1–999. Nur Index.html; Server (stueckSpeichern, Spalte Menge, Summen, Reporting) unverändert.
- Tests: tests/t_heilsarmee_ui.py (Menge vorbelegt, Minus/Plus, gesendet, 390 px), t_heilsarmee.js 57, t_heilsarmee_tabs.js 15.

## 1.5.0 Reuse und Suche im Gerät (03.12.2026)
Jonas B. 03.12.2026: Reuse-Stücke im selben Tool bepreisen; Exporte einlesen statt in den Datenbanken suchen; Start über EAN, Nummer oder Text.
- **Tab «Reuse»**: Inhalt des Reuse-Exports aus Bubble. Einlesen von Hand: Startseite › «Reuse-Export einlesen» (CSV-Datei wählen). Der Tab wird ersetzt.
  Akzeptiert werden der Export von Claude (Spalten PG-ID, Nr, Status, Beschreibung, Marke, Kategorie, Neuwert CHF, Wert angenommen CHF, Menge, Lagerort, Kanal, Quelle, Ort Sammelstelle)
  und der Bubble-Export «Core Objects» (Core - Desc Full, Core PG ID - Readable …; der Ort der Sammelstelle kommt dann aus dem Namen der Quelle).
  Verkaufte, entsorgte und Test-Stücke fallen weg. Eine falsche oder leere Datei wird abgelehnt; hat die Datei weniger als halb so viele Stücke wie bisher, fragt das Tool nach.
  Ablauf (Entscheid Jonas B.): Jonas fragt Claude nach einem Export, Claude erstellt ihn über die Bubble-Sitzung in Jonas' Chrome, Jonas liest die Datei ein. Kein API-Schlüssel, kein Auslöser.
- **Tab «Retouren»**: Abbild aller Tabs aus `RETURN_TABS` (Heilsarmee zuerst, dieselbe PG-ID einmal). Wird beim ersten Start angelegt, mit «Retouren aktualisieren» erneuert
  und im Hintergrund aufgefrischt, wenn es älter als 12 Stunden ist. Das Return Tool wird weiterhin nur gelesen.
- **Suche**: Die Oberfläche lädt beide Listen einmal (`daten()`) und sucht im Gerät, ohne Wartezeit. 6–14 Ziffern = EAN (exakt); 1–5 Ziffern = Nummer (Reuse-Nr oder Zahl der PG-ID);
  PG-…/RU… = ID (Striche und Leerschläge egal); sonst Wörter in Bezeichnung, Marke und ID. Treffer tragen «Retoure» oder «Reuse», Reuse-Treffer zeigen die Sammelstelle. Höchstens 20 Treffer.
  Kein Treffer bei EAN oder PG-ID: Der Server sucht wie bisher live im Return Tool (eben erfasste Retouren). Sind die Daten noch nicht geladen, sucht ebenfalls der Server.
- **Reuse-Stück**: «Gebraucht» ist vorgewählt (Neu bleibt wählbar), Preisregel unverändert (75% Rabatt auf den Neuwert, auf die Preisstufe gerundet). «Wert laut Bubble» steht nur als Orientierung da.
  Gespeichert im Tab «Stücke» wie bisher: Quelle «Reuse», PG-ID = Reuse-ID, OVP CHF = Neuwert, Bemerkung «Sammelstelle: …». Keine neue Spalte, bestehende Zeilen bleiben unberührt.
- Titel «Brockipreis» ohne «(Preis-Gun)».
- Stand der Listen (Anzahl, Zeitpunkt) in den Script-Eigenschaften `HA_STAND_RETOUREN` und `HA_STAND_REUSE`; Anzeige auf der Startseite.
- Tests: t_heilsarmee.js 57, t_heilsarmee_tabs.js 15, t_heilsarmee_daten.js 33, t_heilsarmee_ui.py 64, t_heilsarmee_reuse_ui.py 37. Echter Export vom 03.12.2026: 2154 Stücke gelesen (7 ohne Neuwert).
- Stand 03.12.2026 17:05: Code im Apps-Script-Projekt gespeichert (Code.gs 33174 / 4235517360, Index.html 44675 / 2725151793, Editor = Repo; vorher 24564 / 1606869215 und 35690 / 2897125031).
  Live läuft weiter Bereitstellungs-Version 9 (1.4.1). Die neue Fassung läuft nur über den Test-Link (/dev, nur für Bearbeiter des Scripts).
  `daten()` einmal im Editor ausgeführt: Tab «Retouren» angelegt (rund 8'550 Stücke, 21 s beim ersten Mal, danach 4 s), Tab «Reuse» mit Kopfzeile, noch leer.
  Offen vor dem Live-Schalten: Klick-Test der Oberfläche am echten Sheet durch Jonas (in Claudes Chrome blockiert die Namensabfrage des Tools die Fernsteuerung), Reuse-Export einlesen, dann neue Bereitstellungs-Version und Eintrag in der Tool-Übersicht.

## 1.6.0 Adminbereich (03.12.2026)
Jonas B. 03.12.2026: «Adminbereich, in dem ich ankreuzen kann ob Nur Reuse, Nur Retoure oder Alles. Dort auch Neues Lot erstellen, Lot abschliessen etc.»
- Admin ist, wessen Mail-Adresse in Config `ADMINS` steht (Standard jonas.b@pretty-good.ch, mehrere mit Komma). Erkannt über das Google-Konto, kein Passwort.
- Admins sehen oben den Knopf «Admin». Darin: **Was die Suche findet** (Alles / Nur Retouren / Nur Reuse; Config `SUCHE`, gilt für alle Geräte ab dem nächsten Start),
  **Lots** (Neues Lot, offene Lots abschliessen), **Daten** (Stand, Retouren aktualisieren, Reuse-Export einlesen), **Einstellungen** (Version, Rabatte, Link zum Sheet).
- Nur Admins dürfen: `neuesLot`, `lotAbschliessen`, `sucheSetzen`, `reuseEinlesen`, `retourenAktualisieren` von Hand. Der Server prüft das, nicht nur die Oberfläche.
  Für alle offen bleiben: Lot öffnen, suchen, Stück übernehmen und löschen, das automatische Auffrischen der Retouren (nur wenn älter als 12 Stunden).
- Wer kein Admin ist, sieht «Neues Lot» und «Lot abschliessen» nicht mehr. Ohne offenes Lot steht ein Hinweis da.
- Bei «Nur Reuse» fragt die Suche das Return Tool auch bei einer EAN ohne Treffer nicht an.
- Tests: t_heilsarmee.js 57, t_heilsarmee_tabs.js 15, t_heilsarmee_daten.js 52, t_heilsarmee_ui.py 64, t_heilsarmee_reuse_ui.py 52.
- Stand 03.12.2026 17:25: 1.6.0 im Apps-Script-Projekt gespeichert (Code.gs 35356 / 1495309219, Index.html 49477 / 3729845884, Editor = Repo). `setup` ausgeführt: Config-Zeilen ADMINS und SUCHE ergänzt.
  Live weiterhin Bereitstellungs-Version 9 (1.4.1); 1.5.0 und 1.6.0 nur über den Test-Link, bis Jonas «Live» sagt.

## 1.6.1 Adminbereich für alle (03.12.2026)
Jonas B. 03.12.2026: «Alle müssen Adminsachen machen können.» Config `ADMINS` steht neu auf «Alle» (Standard im Code und im Sheet): jede Person sieht den Adminbereich.
Wer später einschränken will, trägt statt «Alle» Mail-Adressen ein. Im Script-Projekt gespeichert 17:40 (Code.gs 35581 / 699945535, Editor = Repo). Live weiterhin Version 9.

## Live 03.12.2026 17:40: Bereitstellungs-Version 10 «1.6.1 Reuse, Suche im Geraet, Adminbereich» (Go Jonas B. «Live», 17:39)
Enthält 1.5.0, 1.6.0 und 1.6.1. Rückfall: Version 9 (1.4.1) über Bereitstellungen verwalten. Vor dem Bereitstellen Editor = Repo geprüft
(Code.gs 35581 / 699945535, Index.html 49477 / 3729845884). Tool-Übersicht Zeile «Heilsarmee Tool» nachgeführt (Version, Test-Adresse).
Tab «Reuse»: 2'153 Stücke (Export 03.12.2026, von Jonas eingelesen). Tab «Retouren»: rund 8'550 Stücke.
Noch nicht am echten Sheet geprüft durch Claude: Klick-Ablauf der Oberfläche (Namensabfrage blockiert die Fernsteuerung); Jonas hat den Test-Link geprüft («Passt»).

## 1.7.0 Lot mit eigenem Namen und eigener Zahl (04.12.2026, live Version 11, 13:07, Go Jonas B.; Rückfall Version 10)
Jonas B. 04.12.2026: «Ich muss beim Tool manuell eine Palette erstellen können. Also selber Name und Zahl geben.»
- Adminbereich › Lots: unter «Neues Lot» die Zeile «Eigener Name, z. B. Palette» mit Feld Name, Feld Zahl und Knopf «Erstellen». Lot-ID = Name-Zahl (z. B. Palette-3).
  Danach verhält sich das Lot wie jedes andere: Stücke Palette-3/1 …, abschliessen, Inventarliste als Tab «Palette-3».
- Server `lotVonHand(name, zahl, von)`, nur Admins. Name: höchstens 30 Zeichen, nur Buchstaben, Ziffern, Leerschlag, Punkt, Binde- und Unterstrich. Zahl: 1 bis 99999.
  Abgelehnt wird: Lot gibt es schon (Gross-/Kleinschreibung egal), ein Tab mit diesem Namen besteht schon (er würde beim Abschluss überschrieben),
  das Sheet liest den Namen als Datum oder Zahl (z. B. «Dez-4»; die Zeile wird zurückgenommen).
- `neuesLot` zählt nur noch Lots mit der Vorsilbe (BRO-): eigene Lots wie Palette-500 verschieben die BRO-Zählung nicht. «BRO» mit eigener Zahl 50 → das nächste automatische Lot ist BRO-51.
- Tests: t_heilsarmee.js 88, t_heilsarmee_daten.js 56, t_heilsarmee_tabs.js 15, t_heilsarmee_ui.py, t_heilsarmee_reuse_ui.py (alle bestanden). Bild: ha_eigenes_lot.png.
- Live seit 04.12.2026 13:07 als Bereitstellungs-Version 11 «1.7.0 Lot mit eigenem Namen und Zahl». Vor dem Einspielen Editor = Repo-Stand 1.6.1 geprüft
  (Code.gs 35581 / 699945535, Index.html 49477 / 3729845884), nachher Editor = Repo (Code.gs 37779 / 2376888599, Index.html 52259 / 477721624; Prüfsumme djb2 mit XOR).
  Die Live-Adresse liefert die neue Oberfläche (eigenesLot, lotVonHand im Quelltext). Tool-Übersicht (TOOL LINKS, Tab Tools) nachgeführt; «Zugänge und Logins» unverändert richtig.
  Nicht am echten Sheet geprüft: ein eigenes Lot wirklich anlegen (hätte ein Test-Lot in den Daten hinterlassen).
- Achtung Projekt-ID: Heilsarmee Tool = 10CtOgvU…, Analyse Tool = 1UahLr-E… (so steht es in TOOL LINKS; in einer Chat-Zusammenfassung vom 12.11.2026 waren die beiden vertauscht).

## 1.7.1 Lagerort aus Bubble sichtbar (04.12.2026, live Version 12, 14:12, Go Jonas B. «Go live»; Rückfall Version 11)
Jonas B. 04.12.2026: «Pal aus dem Reuse Bubble Export sollte im Tool angezeigt werden.» Gemeint ist der Lagerort aus Bubble (Werte wie PAL 14, ZRH 2, BASEL 1, IKEA, Analyse).
- Reuse-Treffer in der Suche und der Stück-Screen zeigen den Lagerort als schwarze Marke neben «Reuse». Die Zeile «Lagerort: …» auf dem Stück-Screen bleibt.
- Nur Index.html (plus VERSION). Daten unverändert: Der Lagerort steht schon im Tab «Reuse» (Spalte Lagerort) und kam bisher nur auf dem Stück-Screen als Textzeile.
- Die Suche findet weiterhin nicht nach Lagerort (kein «PAL 14» als Suchwort).
- Tests: t_heilsarmee_reuse_ui.py (Marke im Treffer und auf dem Stück-Screen), übrige unverändert bestanden.
- Live seit 04.12.2026 14:12 als Bereitstellungs-Version 12 «1.7.1 Lagerort aus Bubble sichtbar». Editor vorher = 1.7.0, nachher = Repo (Code.gs 37779 / 1880270390, Index.html 52550 / 3922757137).
  Die Live-Adresse liefert die neue Oberfläche. TOOL LINKS nachgeführt. Nicht am echten Sheet durchgeklickt (Namensabfrage blockiert die Fernsteuerung).

## 1.8.0 Keine Palette doppelt (07.12.2026, Go Jonas B. 14:41)
- Entscheid Jonas B. 07.12.2026: «Die Tools sollen keine Paletten eröffnen können, die es schon gibt.» Heilsarmee-Paletten entstehen auch im Lager Scan (Sheet «Lager Scan DB TEST» von Jonas M., Tab «Paletten», Spalte «Lagerort»).
- `neuesLot` zählt die nächste Nummer über die Lots hier und die Lagerorte im Lager Scan; `lotVonHand` lehnt Namen ab, die es dort schon gibt. Vergleich ohne Gross-/Kleinschreibung, Leerschläge, Striche. Lager Scan nicht lesbar = kein Lot (Fehlermeldung). Config `LAGER_SCAN_ID`, «aus» schaltet die Prüfung ab.
- Tests: tests/t_heilsarmee_palette.js (15), bestehende Tests angepasst (Stub Lager Scan).
- Live seit 07.12.2026 14:46 als Bereitstellungs-Version 13. Editor vorher = 1.7.1 (Code.gs 37779 / 1880270390, Index.html 52550 / 3922757137), nachher = Repo (Code.gs 39901 / 153339074, Index.html 52964 / 762025838). `setup` 14:44 (Config-Zeile LAGER_SCAN_ID). TOOL LINKS nachgeführt.
- Gegenrichtung (Lager Scan prüft Heilsarmee Tool) fehlt: Code bei Jonas M.
- Daten 04./07.12.2026: BRO-4 bis 10 im Sheet abgeschlossen (4–7 «nicht geliefert»), BRO-11 in den Lager Scan verschoben, BRO-11 bis 17 hier storniert (Nummern liegen im Lager Scan).
