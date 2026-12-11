"""Heilsarmee Tool 1.5.0: Suche im Gerät über Retouren und Reuse, Reuse-Stück, Daten einlesen. Schein-Server, erfundene Daten.
Lauf: python3 tests/t_heilsarmee_reuse_ui.py [Ordner für Bilder]"""
import os, sys
from playwright.sync_api import sync_playwright

HTML = open(os.path.join(os.path.dirname(__file__), '..', 'apps', 'heilsarmee', 'Index.html'), encoding='utf-8').read()
BILD = sys.argv[1] if len(sys.argv) > 1 else None
MOCK = """
<script>
window.SAVES = []; window.STUECKE = []; window.RUFE = []; window.LOTS = [{lot:'BRO-1',status:'Offen',eroeffnet:'03.12.2026 08:00',stuecke:0,summe:0}];
window.ALT = new URLSearchParams(location.search).get('alt') === '1';
const RET = [['PG-100','Testmarke Speiseteller',1,'7612345678901',39,'HEI-1'],['PG-101','Beispiel Lampe',2,'0012345678905',118,'ONL-3'],['PG-13503','Beispiel Hocker',1,'',60,'HEI-2']];
let REUSE = [['RU1740','1740','Stuhl Holz','Testmarke','Möbel',120,40,1,'H-2','EHF Muri','Muri'],['PG–RU–13503','13503','Pfanne 28 cm','','Haushalt',49.9,null,4,'','Wädi','Wädenswil'],
  ['RU1800','1800','Lampe ohne Neuwert','','Licht',null,null,1,'','EHF Bern','Bern']];
for (let i = 0; i < 30; i++) REUSE.push(['RU3' + (100 + i), String(3100 + i), 'Glas Serie ' + i, '', 'Haushalt', 10, 3, 1, '', 'EHF Thun', 'Thun']);
REUSE.push(['RU4001','4001','Lampe Messing','','Beleuchtung',60,20,1,'ZRH-4','EHF Bern','Bern'], ['RU4002','4002','Hocker rot','','Möbel',40,15,1,'ZRH-4','EHF Bern','Bern']);
const daten = () => ({retouren: RET, reuse: REUSE, vergeben: {'PG-101': 'BRO-0/3 (BRO-0)'}, stand: {retouren: {am: Date.now() - (ALT ? 20 : 1) * 3600000, n: RET.length}, reuse: {am: Date.now() - 7200000, n: REUSE.length}}, jetzt: Date.now()});
const API = {
  sucheSetzen: (w) => { window.SUCHE = w; return {suche: w}; },
  getBootstrap: () => ({version:'1.5.0',rabattNeu:.5,rabattGebraucht:.75,stufen:[1.9,2.9,4.9,6.9,9.9,14.9,18.9,24.9,29.9,39,49,59],lots:LOTS,user:'',admin:new URLSearchParams(location.search).get('admin')!=='0',suche:new URLSearchParams(location.search).get('suche')||'Alles',sheetUrl:'https://sheet.test/x'}),
  daten: daten,
  retourenAktualisieren: () => { RET.push(['PG-999','Frisch erfasst',1,'',20,'']); const d = daten(); d.stand.retouren.am = Date.now(); return d; },
  reuseEinlesen: (txt, von, ok) => { if (txt.indexOf('PG-ID') < 0) throw new Error('Das ist kein Reuse-Export: Spalten «PG-ID» und «Beschreibung» fehlen.');
    if (!ok && txt.indexOf('KLEIN') >= 0) throw new Error('Bitte bestätigen: Die Datei hat nur 1 Stücke, bisher waren es 33. Trotzdem einlesen? [bestaetigen]');
    REUSE = [['RU1','1','Aus der Datei','','',20,5,1,'','Wädi','Wädenswil']]; return daten(); },
  neuesLot: () => { LOTS.unshift({lot:'BRO-2',status:'Offen',eroeffnet:'',stuecke:0,summe:0}); return {lot:'BRO-2',lots:LOTS}; },
  lotVonHand: (n, z, von) => { window.EIGEN = [n, z, von]; const id = n + '-' + Number(z); if (LOTS.some(x => x.lot.toLowerCase() === id.toLowerCase())) throw new Error('Lot ' + id + ' gibt es schon.');
    LOTS.unshift({lot:id,status:'Offen',eroeffnet:'04.12.2026 12:40',stuecke:0,summe:0}); return {lot:id,lots:LOTS}; },
  lotStuecke: () => STUECKE,
  suche: (q) => ({treffer: q === '7600000000001' ? [{id:'PG-555',bez:'Nur live gefunden',menge:1,ean:q,ovp:30,ort:'',vergeben:''}] : []}),
  stueckSpeichern: (p) => { SAVES.push(p); const pos = p.lot + '/' + (STUECKE.length + 1); STUECKE.unshift({pos, bez:p.bez, menge:p.menge, zustand:p.zustand, ovp:p.ovp, preis:p.preis || 14.9}); return {pos, preis: STUECKE[0].preis, stuecke: STUECKE}; },
  stueckLoeschen: (pos) => { STUECKE = STUECKE.filter(x => x.pos !== pos); return {stuecke: STUECKE}; },
};
window.google = {script: {run: (function mk(ok, ko) { return new Proxy({}, {get: (t, k) => {
  if (k === 'withSuccessHandler') return (f) => mk(f, ko);
  if (k === 'withFailureHandler') return (f) => mk(ok, f);
  return (...a) => { RUFE.push(k); setTimeout(() => { try { ok(API[k](...a)); } catch (e) { ko(e); } }, 5); };
}}); })(null, null)}};
localStorage.setItem('ha.name', JSON.stringify('Tester'));
</script>
"""
fehler = []
def check(name, cond):
    print(('OK   ' if cond else 'FAIL ') + name)
    if not cond: fehler.append(name)

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page()
    pg.on('dialog', lambda d: d.accept())
    ctx.route('http://ha.test/**', lambda r: r.fulfill(content_type='text/html; charset=utf-8', body=HTML.replace('<script>', MOCK + '<script>', 1)))
    pg.goto('http://ha.test/')
    pg.wait_for_function("typeof D !== 'undefined' && D !== null")
    pg.click('#chipAdmin'); st = pg.inner_text('#standText')
    check('Adminbereich zeigt den Stand beider Listen', 'Retouren: 3 Stücke' in st and 'Reuse: 35 Stücke' in st)
    check('frisches Abbild: kein Aktualisieren im Hintergrund', 'retourenAktualisieren' not in pg.evaluate('RUFE'))
    check('Daten-Knöpfe passen auf 390 px', pg.eval_on_selector('#btnReuseEin', 'e => e.getBoundingClientRect().right') <= 390)
    pg.click('#btnZurueck')
    pg.click('text=BRO-1')
    n0 = pg.evaluate("RUFE.filter(x => x === 'suche').length")
    # Text: Retoure und Reuse gemischt, mit Marke
    pg.fill('#q', 'testmarke'); pg.keyboard.press('Enter')
    tr = pg.inner_text('#treffer')
    check('Textsuche findet Retoure und Reuse (Marke)', 'Testmarke Speiseteller' in tr and 'Testmarke Stuhl Holz' in tr and 'RETOURE' in tr.upper() and 'REUSE' in tr.upper())
    check('Reuse-Treffer zeigt Neuwert und Sammelstelle', 'Neuwert CHF 120.00' in tr and 'Muri' in tr)
    check('1.7.1 Reuse-Treffer zeigt den Lagerort aus Bubble als Marke', pg.locator('#treffer .tag.ort').count() == 1 and pg.inner_text('#treffer .tag.ort') == 'H-2')
    check('Suche lief im Gerät (kein Server-Aufruf)', pg.evaluate("RUFE.filter(x => x === 'suche').length") == n0)
    if BILD: pg.screenshot(path=os.path.join(BILD, 'ha_reuse_treffer.png'))
    # Nummer
    pg.fill('#q', '1740'); pg.click('#btnSuchen')
    pg.click('#treffer button'); check('1.7.1 Stück-Screen zeigt den Lagerort als Marke', pg.inner_text('#stueckKopf .tag.ort') == 'H-2')
    if BILD: pg.screenshot(path=os.path.join(BILD, 'ha_lagerort_stueck.png'))
    pg.click('#btnZurueck'); pg.fill('#q', '1740'); pg.click('#btnSuchen')
    check('Nummer 1740: Reuse-Stück', 'RU1740' in pg.inner_text('#treffer') and pg.locator('#treffer button').count() == 1)
    pg.fill('#q', '13503'); pg.click('#btnSuchen')
    tr = pg.inner_text('#treffer')
    check('Nummer 13503: Reuse und Retoure mit dieser Zahl', 'PG–RU–13503' in tr and 'PG-13503' in tr and pg.locator('#treffer button').count() == 2)
    for q in ['ru1740', 'RU 1740']:
        pg.fill('#q', q); pg.click('#btnSuchen'); check('ID «' + q + '»', pg.locator('#treffer button').count() == 1 and 'RU1740' in pg.inner_text('#treffer'))
    pg.fill('#q', 'pg-ru-13503'); pg.click('#btnSuchen'); check('ID mit Bindestrichen findet die ID mit Halbgeviertstrichen', 'Pfanne' in pg.inner_text('#treffer') and pg.locator('#treffer button').count() == 1)
    pg.fill('#q', 'pg-101'); pg.click('#btnSuchen'); check('PG-ID Retoure, schon vergeben', 'Beispiel Lampe' in pg.inner_text('#treffer') and 'schon in BRO-0/3' in pg.inner_text('#treffer'))
    pg.fill('#q', 'glas'); pg.click('#btnSuchen')
    check('Viele Treffer: 20 gezeigt, Hinweis', pg.locator('#treffer button').count() == 20 and '30 Treffer' in pg.inner_text('#treffer'))
    pg.fill('#q', 'gibtesnicht'); pg.click('#btnSuchen')
    check('Text ohne Treffer: Hinweis, kein Server-Aufruf', 'Nichts gefunden' in pg.inner_text('#treffer') and 'Retouren aktualisieren' in pg.inner_text('#treffer') and pg.evaluate("RUFE.filter(x => x === 'suche').length") == n0)
    # EAN
    pg.fill('#q', '12345678905'); pg.click('#btnSuchen')
    check('EAN ohne führende Nullen, Stück vergeben: Liste statt Sprung', pg.is_visible('#screen-lot') and 'Beispiel Lampe' in pg.inner_text('#treffer'))
    pg.fill('#q', '7600000000001'); pg.click('#btnSuchen'); pg.wait_for_selector('#screen-stueck.active')
    check('EAN nicht im Abbild: live im Return Tool gesucht', 'Nur live gefunden' in pg.inner_text('#stueckKopf') and pg.evaluate("RUFE.filter(x => x === 'suche').length") == n0 + 1)
    pg.click('#btnZurueck')
    pg.fill('#q', '7612345678901'); pg.keyboard.press('Enter'); pg.wait_for_selector('#screen-stueck.active')
    check('Scan Retoure: direkt zum Stück, kein Zustand vorgewählt', 'Testmarke Speiseteller' in pg.inner_text('#stueckKopf') and pg.is_disabled('#btnUebernehmen') and not pg.is_visible('#preisBox'))
    pg.click('#btnNeu'); check('Retoure Neu 39 → 18.90 wie bisher', pg.inner_text('#preisGross') == '18.90')
    check('Titel ohne «Preis-Gun»', pg.inner_text('#preisBox .lbl').strip().upper() == 'BROCKIPREIS')
    pg.click('#btnUebernehmen'); pg.wait_for_selector('#screen-lot.active')
    s = pg.evaluate('SAVES')[-1]
    check('Retoure gespeichert wie bisher', s['quelle'] == 'Retoure' and s['pgid'] == 'PG-100' and s['ean'] == '7612345678901' and s['bemerkung'] == '' and s['preis'] is None)
    pg.fill('#q', 'PG-100'); pg.click('#btnSuchen'); check('eben gespeichert: sofort als vergeben markiert', 'schon in BRO-1/1' in pg.inner_text('#treffer'))
    # Reuse-Stück
    pg.fill('#q', 'pfanne'); pg.click('#btnSuchen'); pg.click('#treffer button')
    k = pg.inner_text('#stueckKopf')
    check('Reuse-Kopf: ID, Kategorie, Neuwert, Sammelstelle', 'PG–RU–13503' in k and 'Haushalt' in k and 'Neuwert CHF 49.90' in k and 'Sammelstelle: Wädi, Wädenswil' in k and 'Wert laut Bubble' not in k)
    check('Reuse: Gebraucht vorgewählt, 49.90 → 14.90', 'sel' in pg.get_attribute('#btnGebraucht', 'class') and pg.inner_text('#preisGross') == '14.90' and not pg.is_disabled('#btnUebernehmen'))
    check('Menge aus dem Export', pg.input_value('#hMenge') == '4')
    if BILD: pg.screenshot(path=os.path.join(BILD, 'ha_reuse_stueck.png'), full_page=True)
    pg.click('#btnUebernehmen'); pg.wait_for_selector('#screen-lot.active')
    s = pg.evaluate('SAVES')[-1]
    check('Reuse gespeichert: Quelle, ID, Neuwert als OVP, Gebraucht, Sammelstelle', s['quelle'] == 'Reuse' and s['pgid'] == 'PG–RU–13503' and s['ovp'] == 49.9 and s['zustand'] == 'Gebraucht' and s['menge'] == 4 and s['bemerkung'] == 'Sammelstelle: Wädi, Wädenswil' and s['preis'] is None)
    pg.fill('#q', '1740'); pg.click('#btnSuchen'); pg.click('#treffer button')
    check('Wert laut Bubble als Orientierung', 'Wert laut Bubble CHF 40.00' in pg.inner_text('#stueckKopf') and pg.inner_text('#preisGross') == '29.90')
    pg.click('#btnNeu'); check('Neu bleibt wählbar: 120 → 59', pg.inner_text('#preisGross') == '59.00')
    pg.click('#btnZurueck')
    pg.fill('#q', '1800'); pg.click('#btnSuchen'); pg.click('#treffer button')
    check('Reuse ohne Neuwert: Preis von Hand nötig', pg.is_disabled('#btnUebernehmen') and 'OVP fehlt' in pg.inner_text('#preisInfo'))
    pg.select_option('#preisHand', '9.9'); check('Preis von Hand gibt frei', not pg.is_disabled('#btnUebernehmen'))
    pg.click('#btnZurueck')
    # Löschen gibt das Stück wieder frei
    pg.click('#stuecke .x'); pg.wait_for_function("window._st && window._st.length === 1")
    pg.fill('#q', '13503'); pg.click('#btnSuchen'); check('nach dem Löschen wieder frei', 'schon in' not in pg.inner_text('#treffer'))
    # 1.9.0 Palette suchen: alle Produkte mit diesem Lagerort aus Bubble
    pg.fill('#q', 'zrh 4'); pg.click('#btnSuchen'); tr = pg.inner_text('#treffer')
    check('1.9.0 Palette ZRH-4: Hinweis und beide Produkte', 'Palette ZRH-4 (Bubble): 2 Produkte' in tr and 'Lampe Messing' in tr and 'Hocker rot' in tr and 'Stuhl Holz' not in tr)
    pg.fill('#q', 'H-2'); pg.click('#btnSuchen'); tr = pg.inner_text('#treffer')
    check('1.9.0 Palette H-2: ein Produkt', 'Palette H-2 (Bubble): 1 Produkt' in tr and 'Stuhl Holz' in tr)
    pg.fill('#q', 'ZRH 4 lampe'); pg.click('#btnSuchen'); tr = pg.inner_text('#treffer')
    check('1.9.1 Palette plus Begriff vorn: nur Lampe auf ZRH-4', 'Lampe Messing' in tr and 'Hocker rot' not in tr and 'ZRH-4 · «lampe»' in tr)
    pg.fill('#q', 'hocker ZRH-4'); pg.click('#btnSuchen'); tr = pg.inner_text('#treffer')
    check('1.9.1 Palette plus Begriff hinten', 'Hocker rot' in tr and 'Lampe Messing' not in tr)
    pg.fill('#q', 'Stuhl Holz'); pg.click('#btnSuchen'); tr = pg.inner_text('#treffer')
    check('1.9.1 normale Wortsuche unverändert', 'Stuhl Holz' in tr and 'Palette' not in tr)
    pg.fill('#q', 'Lampe'); pg.click('#btnSuchen'); check('1.9.0 Textsuche zeigt Lagerort weiter', pg.inner_text('#treffer .tag.ort') == 'ZRH-4')
    # 1.9.0 Preis von Hand nur aus der Liste
    check('1.9.0 Preis von Hand ist eine Auswahl', pg.evaluate("document.getElementById('preisHand').tagName") == 'SELECT')
    # Englisch
    pg.click('#lgEN'); tr = pg.inner_text('#treffer')
    check('Englisch: Treffer', 'New value CHF' in tr and 'RETURN' in tr.upper())
    pg.click('#lgDE'); pg.click('#btnZurueck')
    # Daten: Retouren aktualisieren, Export einlesen
    pg.click('#chipAdmin'); pg.click('#btnRetAkt'); pg.wait_for_function("D.nRet === 4")
    check('Retouren aktualisiert: 4 Stücke', 'Retouren: 4 Stücke' in pg.inner_text('#standText'))
    pg.set_input_files('#reuseDatei', {'name': 'falsch.csv', 'mimeType': 'text/csv', 'buffer': 'Name,Preis\nA,1\n'.encode()})
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('kein Reuse-Export') >= 0")
    check('falsche Datei: Meldung, Daten bleiben', pg.evaluate('D.nReuse') == 35)
    pg.set_input_files('#reuseDatei', {'name': 'reuse.csv', 'mimeType': 'text/csv', 'buffer': '﻿PG-ID,Beschreibung\nRU1,KLEIN Äpfel\n'.encode('utf-8')})
    pg.wait_for_function("D.nReuse === 1")
    check('Export eingelesen (kleine Datei nach Bestätigung)', 'Reuse: 1 Stücke' in pg.inner_text('#standText') and pg.evaluate("RUFE.filter(x => x === 'reuseEinlesen').length") == 3)
    if BILD: pg.screenshot(path=os.path.join(BILD, 'ha_reuse_start.png'), full_page=True)
    pg.click('#btnZurueck'); pg.click('#lotListe >> text=BRO-1'); pg.fill('#q', 'datei'); pg.click('#btnSuchen')
    check('Suche nutzt sofort die neuen Daten', 'Aus der Datei' in pg.inner_text('#treffer'))
    # 1.6.0 Adminbereich
    pg.click('#btnZurueck'); pg.click('#chipAdmin')
    check('Admin: Titel, Alles gewählt', pg.inner_text('#titel').upper() == 'ADMIN' and 'sel' in pg.get_attribute('#aSucheWahl [data-w="Alles"]', 'class'))
    check('Admin: Lots mit Abschliessen (leeres Lot gesperrt)', 'BRO-1' in pg.inner_text('#aLots') and pg.locator('#aLots .x').count() == 1)
    check('Admin: Info mit Version und Rabatten, Link zum Sheet', 'Rabatt Neu 50%' in pg.inner_text('#aInfoText') and pg.get_attribute('#aSheet', 'href') == 'https://sheet.test/x')
    check('Admin: 3 Such-Knöpfe passen auf 390 px', pg.eval_on_selector('#aSucheWahl', 'e => e.getBoundingClientRect().right') <= 390 and pg.evaluate('document.documentElement.scrollWidth') <= 390)
    pg.click('#aSucheWahl [data-w="Nur Reuse"]'); pg.wait_for_function("boot.suche === 'Nur Reuse'")
    check('Admin: Nur Reuse gesetzt und markiert', 'sel' in pg.get_attribute('#aSucheWahl [data-w="Nur Reuse"]', 'class') and pg.evaluate('SUCHE') == 'Nur Reuse')
    if BILD: pg.screenshot(path=os.path.join(BILD, 'ha_admin.png'), full_page=True)
    # 1.9.0: kein automatisches Lot mehr; «Neues Lot» (Startseite) führt zu Name und Zahl
    check('Admin: kein Knopf für automatisches Lot mehr', pg.locator('#aNeuesLot').count() == 0)
    pg.click('#btnZurueck'); pg.click('#btnNeuesLot'); pg.wait_for_timeout(300)
    check('Neues Lot: führt in den Adminbereich zu Name und Zahl, kein Aufruf', pg.is_visible('#screen-admin') and pg.evaluate('document.activeElement.id') == 'eName' and 'neuesLot' not in pg.evaluate('RUFE') and 'Name und Zahl' in pg.inner_text('#toast'))
    # 1.7.0 Lot mit eigenem Namen und eigener Zahl
    check('Eigenes Lot: Felder Name, Zahl und Knopf passen auf 390 px', pg.is_visible('#eName') and pg.is_visible('#eZahl') and pg.eval_on_selector('#btnEigenesLot', 'e => e.getBoundingClientRect().right') <= 390
          and pg.eval_on_selector('#eName', 'e => e.getBoundingClientRect().width') >= 110)
    pg.click('#btnEigenesLot'); check('ohne Name: Hinweis, kein Aufruf', 'Namen' in pg.inner_text('#toast') and 'lotVonHand' not in pg.evaluate('RUFE'))
    pg.fill('#eName', 'Palette'); pg.click('#btnEigenesLot'); check('ohne Zahl: Hinweis, kein Aufruf', 'Zahl' in pg.inner_text('#toast') and 'lotVonHand' not in pg.evaluate('RUFE'))
    pg.fill('#eZahl', '3'); pg.keyboard.press('Enter'); pg.wait_for_function("boot.lots.some(x => x.lot === 'Palette-3')")
    check('Eigenes Lot erstellt: Name, Zahl und Person gesendet', pg.evaluate('EIGEN') == ['Palette', '3', 'Tester'])
    check('steht im Adminbereich in der Liste, Felder geleert', 'Palette-3' in pg.inner_text('#aLots') and pg.input_value('#eName') == '' and pg.input_value('#eZahl') == '')
    if BILD: pg.screenshot(path=os.path.join(BILD, 'ha_eigenes_lot.png'), full_page=True)
    pg.fill('#eName', 'palette'); pg.fill('#eZahl', '3'); pg.click('#btnEigenesLot'); pg.wait_for_function("document.getElementById('toast').textContent.indexOf('gibt es schon') >= 0")
    check('doppelt: Meldung vom Server, Eingabe bleibt', pg.input_value('#eName') == 'palette')
    pg.fill('#eName', ''); pg.fill('#eZahl', '')
    pg.click('#lgEN'); check('Englisch: Titel und Platzhalter', 'NAME AND NUMBER' in pg.inner_text('#screen-admin').upper() and pg.get_attribute('#eZahl', 'placeholder') == 'No.'); pg.click('#lgDE')
    pg.click('#btnZurueck'); check('Startseite zeigt das eigene Lot', 'Palette-3' in pg.inner_text('#lotListe'))
    pg.click('#lotListe >> text=Palette-3'); check('eigenes Lot lässt sich öffnen', pg.is_visible('#screen-lot') and pg.inner_text('#titel').upper() == 'PALETTE-3')
    pg.click('#btnZurueck'); pg.click('#chipAdmin')
    pg.click('#btnZurueck'); pg.click('#lotListe >> text=BRO-1')
    n1 = pg.evaluate("RUFE.filter(x => x === 'suche').length")
    pg.fill('#q', 'testmarke'); pg.click('#btnSuchen')
    check('Nur Reuse: Text findet keine Retoure', pg.inner_text('#treffer').count('RETOURE') == 0 and 'Nichts gefunden' in pg.inner_text('#treffer'))
    pg.fill('#q', 'datei'); pg.click('#btnSuchen'); check('Nur Reuse: Reuse wird gefunden', 'Aus der Datei' in pg.inner_text('#treffer'))
    pg.fill('#q', '7600000000001'); pg.click('#btnSuchen')
    check('Nur Reuse: EAN ohne Treffer fragt das Return Tool nicht', pg.is_visible('#screen-lot') and pg.evaluate("RUFE.filter(x => x === 'suche').length") == n1)
    pg.click('#btnZurueck'); pg.click('#chipAdmin'); pg.click('#aSucheWahl [data-w="Nur Retouren"]'); pg.wait_for_function("boot.suche === 'Nur Retouren'")
    pg.click('#btnZurueck'); pg.click('#lotListe >> text=BRO-1')
    pg.fill('#q', 'datei'); pg.click('#btnSuchen'); check('Nur Retouren: Reuse wird nicht gefunden', 'Nichts gefunden' in pg.inner_text('#treffer'))
    pg.fill('#q', 'speiseteller'); pg.click('#btnSuchen'); check('Nur Retouren: Retoure wird gefunden', 'Testmarke Speiseteller' in pg.inner_text('#treffer'))
    check('Admin sieht «Lot abschliessen» im Lot', pg.is_visible('#btnAbschliessen'))
    # Nicht-Admin
    p3 = ctx.new_page(); p3.on('dialog', lambda d: d.accept()); p3.goto('http://ha.test/?admin=0&suche=Nur%20Reuse'); p3.wait_for_function("typeof D !== 'undefined' && D !== null")
    check('Nicht-Admin: kein Admin-Chip, kein Neues Lot', not p3.is_visible('#chipAdmin') and not p3.is_visible('#btnNeuesLot') and 'BRO-1' in p3.inner_text('#lotListe'))
    p3.click('#lotListe >> text=BRO-1')
    check('Nicht-Admin: kein «Lot abschliessen», Suche geht', not p3.is_visible('#btnAbschliessen') and p3.is_visible('#q'))
    p3.fill('#q', 'speiseteller'); p3.click('#btnSuchen'); check('Nicht-Admin: Einstellung Nur Reuse gilt', 'Nichts gefunden' in p3.inner_text('#treffer'))
    p3.close()
    # Abbild älter als 12 h: Hintergrund-Auffrischung
    p2 = ctx.new_page(); p2.goto('http://ha.test/?alt=1'); p2.wait_for_function("typeof D !== 'undefined' && D && D.nRet === 4")
    check('altes Abbild wird im Hintergrund aufgefrischt', 'retourenAktualisieren' in p2.evaluate('RUFE'))
    # Tempo mit grosser Liste
    ms = p2.evaluate("""() => { const r = [], u = []; for (let i = 0; i < 6000; i++) r.push(['PG-' + (20000 + i), 'Artikel Nummer ' + i + ' mit langem Namen', 1, String(7600000000000 + i), 10, 'X']);
      for (let i = 0; i < 2200; i++) u.push(['RU' + i, String(i), 'Ding ' + i, 'Marke', 'Kat', 10, 3, 1, '', 'Q', 'O']);
      datenSetzen({retouren: r, reuse: u, vergeben: {}, stand: {}, jetzt: Date.now()}); const t0 = performance.now();
      ['artikel 5999', '7600000005999', '2199', 'ding', 'pg-25999'].forEach((q) => sucheLokal(q)); return performance.now() - t0; }""")
    check('5 Suchen über 8200 Stücke unter 100 ms (%.1f ms)' % ms, ms < 100)
    b.close()
print('\n%d Fehler' % len(fehler) if fehler else '\nAlle bestanden')
sys.exit(1 if fehler else 0)
