# vidaXL Erfassung – Suche wiederholt sich, Entwurf übersteht das Neuladen (30.11.2026)

Auftrag Jonas B.: «Das vidaXL Tool bleibt oft hängen. Man muss es dann neu laden und die eingegebenen Infos sind weg.» Danach: «Ja, bauen und live schalten».

## Befund (Ausführungen 25.11.–30.11.2026, 430 Aufrufe)

| Befund | Zahl |
|---|---|
| Gespeicherte Stücke (saveItem) | 127 |
| Neu geladen (doGet) | 38, davon 4 nach einer Pause oder am Tagesanfang |
| Neu geladen wegen Hänger | 34: 32 nach lookupProduct, 2 nach matchCheck (Handeingabe) |
| Server in diesen Fällen | hatte jedes Mal korrekt geantwortet («Abgeschlossen», 3–8 s) |
| Hänger nach saveItem | keiner |

- Neu geladen wurde rund 10 s nach dem Klick auf «Suchen». Der Wächter vom 06.11. (20 s) kam darum nie zum Zug.
- Das erste Stück nach dem Neuladen klappt fast immer, der Hänger kommt bei einem der nächsten. Vermutung: Die Verbindung reisst zwischen zwei Stücken ab (WLAN, Handy). Nicht bewiesen.
- Beleg für verlorene Antworten im Tab Events: 16.11. «Keine Antwort, Versuch 1, 20 s, sichtbar», danach «Antwort nach Wiederholung, 4349 ms».
- Dauer auf dem Server: lookupProduct Median 4.6 s, 90% unter 7.4 s, höchstens 12.2 s; saveItem Median 4.1 s.

## Änderung (nur Index.html, Code.gs unverändert, VERSION bleibt 1.2.1)

Die Änderung steht als Paare in `apps/vidaxl/umbau_3011.py`; die Teile des Originals, auf denen sie geprüft wurde, in `apps/vidaxl/teile/` (je per Prüfsumme mit dem Editor verglichen).

| Teil | Was |
|---|---|
| Suche | Nach 7 s ohne Antwort startet ein zweiter Versuch, nach weiteren 7 s ein dritter; die älteren laufen weiter, die erste Antwort gilt. Nach dem dritten wird 12 s gewartet, dann Meldung «Keine Antwort vom Server» mit «Nochmals versuchen». Netzfehler: nächster Versuch nach 0.8 s. |
| Stand | `#suchStatus` unter dem SKU-Feld: «Suche läuft … 5 s», ab dem zweiten Versuch «Dauert länger als üblich. Zweiter Versuch läuft … Bitte nicht neu laden.» |
| Entwurf | `entwurfMerken` legt SKU, Produkt, getippte Bezeichnung und Stand in localStorage (`vx.entwurf`), `entwurfHolen` stellt sie nach dem Start wieder her (30 Minuten gültig). Lief eine Suche, startet sie von selbst. `save()` leert den Entwurf. |
| Speichern | unverändert. Neu nur ein Merker `vx.speichert`: Wird während eines laufenden Speicherns neu geladen, kommt der Hinweis, das Stück im Sheet zu prüfen. Kein zweiter Speicherversuch (Doppelerfassung). |
| Fehler beim Anzeigen | wurden nach der Antwort verschluckt (leere Anzeige); jetzt Meldung und Protokoll. |
| Protokoll (Tab Events, «App: …») | «Versuch 2/3», «Antwort» (welcher Versuch, Dauer), «Keine Antwort», «Suchfehler», «Anzeigefehler», «Neu geladen» (SKU, Stand, Alter), «Neu geladen während Speichern». |

## Prüfung

- `tests/t_vidaxl_3011_ui.py`: 43 Prüfungen auf einer Testseite aus den echten Teilen plus Umbau, Server als Attrappe (verlorene Antwort, späte Antwort, Netzfehler, Neuladen in jedem Stand, gleiche Speicherdaten wie vorher, Gegenprobe alter Stand).
- Editor nach dem Einspielen: alle geänderten Teile mit der getesteten Fassung prüfsummengleich; Index.html 54464 Zeichen, djb2 3770799206 (vorher 48242 / 1428882105). Kein Funktionsname doppelt.
- Testversion (/dev), am Rechner: Suche 136609 zeigt «Suche läuft …», Produkt erscheint; nach Neuladen steht das Produkt wieder da.
- **Live: Version 9, 30.11.2026 18:38. Rückfall: Version 8.** Die Kontrolle der Live-Adresse nach dem Bereitstellen fiel aus (Verbindung zum Browser abgebrochen).
- Nicht prüfbar von hier: Simons Handy im Lager-WLAN. Ob die Hänger verschwinden, zeigen die Einträge «App: …» im Tab Events.

## Auswerten nach ein paar Tagen

- Viele «Versuch 2» mit «Antwort von Versuch 2»: Antworten gehen wirklich verloren, die Wiederholung fängt es ab.
- «Antwort von Versuch 1 von 2»: Der Server war nur langsam; allenfalls die 7 s erhöhen.
- «Neu geladen | Stand: Suche lief»: Es wird immer noch während der Suche neu geladen.
- «Neu geladen | Stand: Produkt/Entscheid/Handeingabe»: Es hängt an einer anderen Stelle als der Suche.
