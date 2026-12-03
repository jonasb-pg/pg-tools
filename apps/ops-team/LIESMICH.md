# Ops Team (öffentlicher Link)

Eigenes Apps-Script-Projekt mit vier Dateien:

- `Code.gs` aus `apps/ops` (unverändert, eine Quelle für beide Projekte)
- `Index.html`, `Modus.gs`, `appsscript.json` aus diesem Ordner

In den Script-Eigenschaften muss `DB_ID` stehen (gleicher Wert wie im Projekt «Ops Tool», `einrichten()` dort gibt ihn aus).
`Index.html` wird nicht von Hand geändert, sondern mit `python3 tools/ops_bauen.py` aus dem Mockup gebaut.
