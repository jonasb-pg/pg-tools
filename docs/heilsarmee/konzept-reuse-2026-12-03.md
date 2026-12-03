# Heilsarmee Tool: Reuse-Stücke bepreisen (Konzept, 03.12.2026)

Auftrag Jonas B. 03.12.2026: Im Heilsarmee Tool auch Reuse-Produkte bepreisen. Stand: Konzept, nichts gebaut, kein Entscheid.

## Befund Bubble (Pretty Good Tool, prettygood.repair/inventory)

| Punkt | Befund 03.12.2026 |
|---|---|
| Export in der Oberfläche | Keiner (Dashboard, Liste, Filter geprüft). Bisherige Exporte machte HuggyStudio im Bubble-Editor. Der Editor ist in Jonas' Chrome nicht angemeldet. |
| Daten-Schnittstelle | Bubble Data API ist eingeschaltet: `/api/1.1/obj/1-coreobject` (dazu Kategorien, Lagerorte, Kanäle, Quellen). Angemeldet kommen alle Felder, ohne Anmeldung nur ID, Nummer, Typ und Datum. 100 Objekte pro Abfrage, alle 13256 in rund 50 Sekunden. |
| Lager Pretty Good | 2155 Reuse-Stücke nicht verkauft und nicht entsorgt (Aufbereitung 1942, Analyse 205, übrige 8). Kanal Heilsarmee: 1909, Ikea 183, Shop 57. |
| Felder | Beschreibung 100%, Kategorie 100%, Neuwert 2143 (99%), «Wert angenommen» 2150, Marke 1139, Lagerort 955, EAN 0, Menge über 1 bei 276. |
| ID | `PG–RU–13503` (mit Halbgeviertstrichen), Typ RU, fortlaufende Nummer. |
| Werte | Neuwert Median CHF 45 (25 bis 80 im mittleren Bereich). «Wert angenommen» liegt im Median bei 38% vom Neuwert. |
| Preisregel heute | Gebraucht = 25% vom Neuwert, auf Preisstufe gerundet: Summe Lager CHF 55141. Summe «Wert angenommen» CHF 76082. Summe Neuwert CHF 216156. |

Export vom 03.12.2026: `reuse-export-bubble-2026-12-03.csv` (2155 Zeilen, 235 KB) in Jonas' Chrome als Download ausgelöst. Nicht im Repo (Betriebsdaten).

## Vorschlag

1. Suche: wie bisher ein Feld. Reuse-Nummer vom Kleber tippen («13503») oder Name. Treffer zeigen die Herkunft als Marke «Reuse» oder «Retoure», weil dieselbe Nummer in beiden Quellen vorkommen kann.
2. Stück: Beschreibung, PG-RU-ID, Kategorie, Lagerort, Neuwert aus Bubble, darunter «Wert laut Bubble» als Orientierung. Zustand ist auf «Gebraucht» vorgewählt. Preisregel und Überschreiben wie heute.
3. Speichern: Tab «Stücke» mit Quelle «Reuse», OVP = Neuwert. Reporting unverändert, Kategorie PG kommt direkt aus Bubble.
4. Datenquelle: Stufe 1 Tab «Reuse» im Sheet HEILSARMEE TOOL aus dem Export (von Hand erneuert). Stufe 2 direkt aus Bubble über die Data API mit einem API-Schlüssel als Script-Eigenschaft (legt Jonas oder HuggyStudio an), Zwischenspeicher wie beim Return Tool.
5. Bubble wird nur gelesen. Status «Verkauft» und Kanal bleiben in Bubble von Hand.

## Offene Entscheide

- Preis für Reuse: Regel 25% vom Neuwert oder «Wert laut Bubble» auf die Preisstufe gerundet.
- Datenquelle Stufe 1 oder gleich Stufe 2 (braucht API-Schlüssel).
- Was steht auf dem Reuse-Kleber (Nummer, QR-Inhalt)? Davon hängt ab, ob Scannen geht.
- Wer setzt das Stück in Bubble auf verkauft bzw. geliefert?
