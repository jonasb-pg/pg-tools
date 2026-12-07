import os; os.chdir(os.path.dirname(os.path.abspath(__file__)))  # Pfade relativ zu tests/
"""Ricardo Tool 07.12.2026 (Jonas): Nachtlauf, Auswahl mit dem Scanner (PG-ID oder EAN, Enter). Erfundene Daten. Lauf: python3 tests/t_ricardo_nachtlauf_scan_ui.py"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright
html = (pathlib.Path(__file__).parent.parent / 'apps/ricardo/Index.html').read_text().replace('<?!= JSON.stringify(lang) ?>', '"de"')
AG = {'kandidaten': [{'id': 'PG-24271', 'ean': '4977766827478', 'titel': 'Beschriftungsgerät', 'zustand': 'Neu und originalverpackt', 'preis': 150, 'fotos': 5, 'grund': '', 'warn': ''},
                     {'id': 'PG-500', 'ean': '7610000000001', 'titel': 'Toaster', 'zustand': 'Gebraucht', 'preis': 45, 'fotos': 4, 'grund': '', 'warn': ''},
                     {'id': 'PG-501', 'ean': '', 'titel': 'Mixer', 'zustand': 'Gebraucht', 'preis': 20, 'fotos': 4, 'grund': 'Startpreis unter CHF 40', 'warn': ''}],
      'eingeplant': [], 'entwuerfe': [], 'fehler': [], 'ende': {'iso': '2026-12-10T19:00'}}
DATEN = {'startDaten': {'version': 't', 'admin': False, 'zustaende': [], 'maengelPflicht': [], 'laufzeit': 6, 'retoureGruende': [], 'kiAktiv': True, 'mailAktiv': True, 'aktiv': 3, 'schwelle': 90},
         'analyseListe': [], 'verkaeufe': {'offen': []}, 'retouren': {'offen': []}, 'agentDaten': AG}
stub = """<script>window.AUFRUFE=[];window.google={script:{run:(function mk(ok,fail){return new Proxy({},{get:function(_,k){
 if(k==='withSuccessHandler')return function(f){return mk(f,fail)}; if(k==='withFailureHandler')return function(f){return mk(ok,f)};
 return function(l,name,args){AUFRUFE.push([name,args]);var D=%s;setTimeout(function(){ok&&ok(JSON.parse(JSON.stringify(D[name]||{})))},5)}}})})()}};</script>""" % json.dumps(DATEN)
html = html.replace('<head>', '<head>' + stub, 1)
fehler = 0
def ok(b, m):
    global fehler
    print('ok' if b else 'FEHLER', m); fehler += 0 if b else 1
def scan(s, x):
    s.fill('#ag-scan', x); s.press('#ag-scan', 'Enter'); s.wait_for_timeout(100)
with sync_playwright() as p:
    b = p.chromium.launch(); s = b.new_page(viewport={'width': 1300, 'height': 1200}); err = []
    s.on('pageerror', lambda e: err.append(str(e)))
    s.set_content(html); s.wait_for_timeout(300)
    s.evaluate("zeige('agent'); ladeAgent()"); s.wait_for_timeout(200)
    ok(s.is_visible('#ag-scan'), 'Scanfeld da')
    s.click('#ag-scan'); scan(s, 'pg-24271')
    ok(s.evaluate("AG_WAHL['PG-24271'] === true") and s.is_checked('input[data-id="PG-24271"]'), 'PG-ID gescannt: ausgewählt')
    ok(s.input_value('#ag-scan') == '' and s.evaluate("document.activeElement.id") == 'ag-scan', 'Feld leer und bereit für den nächsten Scan')
    ok('Für die Nacht einplanen (1)' in s.text_content('#ag-start'), 'Knopf zählt 1')
    scan(s, '7610000000001')
    ok(s.evaluate("AG_WAHL['PG-500'] === true") and 'Für die Nacht einplanen (2)' in s.text_content('#ag-start'), 'EAN gescannt: ausgewählt')
    scan(s, 'PG-501')
    ok(not s.evaluate("!!AG_WAHL['PG-501']") and 'Startpreis unter CHF 40' in s.inner_text('body'), 'nicht möglich: nicht ausgewählt, Grund gemeldet')
    scan(s, 'PG-999')
    ok('PG-999 steht nicht in der Liste' in s.inner_text('body'), 'unbekannt: Meldung')
    scan(s, 'PG-24271')
    ok('war schon ausgewählt' in s.inner_text('body') and 'Für die Nacht einplanen (2)' in s.text_content('#ag-start'), 'doppelt gescannt: bleibt bei 2')
    ok(not err, 'keine JS-Fehler ' + str(err))
    b.close()
print('FEHLER:', fehler); sys.exit(1 if fehler else 0)
