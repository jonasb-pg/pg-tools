"""Ops Tool: Oberfläche mit dem echten Server-Code hinter einem Schein-Sheet. Erfundene Daten. Lauf: python3 tests/t_ops_ui.py [Ordner für Bilder]"""
import os, sys, json
from playwright.sync_api import sync_playwright
W = os.path.join(os.path.dirname(__file__), '..')
HTML = open(os.path.join(W, 'apps', 'ops', 'Index.html'), encoding='utf-8').read()
BILD = sys.argv[1] if len(sys.argv) > 1 else None

def mock(kern, heute='2026-12-03'):
    def woche(mo, kw, off):
        tage = []
        for i in range(5):
            d = '2026-12-%02d' % (off + i) if off + i <= 31 else '2027-01-%02d' % (off + i - 31)
            if mo == '2026-11-30': d = '2026-11-30' if i == 0 else '2026-12-%02d' % i
            tage.append({'d': d, 'schichten': [
                {'s': 'Logistik', 'wer': 'Dora (0.5)' if i == 0 else 'Dora', 'auf': ['Abholung Reuse', 'Logistik Intern'], 'spez': 'Lieferwagen in den Service' if i == 2 else '', 'fehlt': ''},
                {'s': 'HQ', 'wer': 'OFFEN' if i in (0, 4) else ('' if i == 3 else 'Cem, Eva'), 'auf': ['Analyse'] if i != 3 else [], 'spez': '', 'fehlt': 'Cem' if i in (0, 4) else ''},
                {'s': 'Aussenlager 1', 'wer': 'Anna', 'auf': ['Inventarisierung', 'Boden putzen'], 'spez': '', 'fehlt': ''},
                {'s': 'Aussenlager 2', 'wer': 'Ben', 'auf': [], 'spez': '', 'fehlt': ''}],
              'abw': ([{'p': 'Cem', 'halb': False, 'grund': 'Ferien'} if kern else {'p': 'Cem', 'halb': False}] if i in (0, 4) else [])})
        return {'mo': mo, 'kw': kw, 'tage': tage}
    d = {'version': '1.0.0', 'kern': kern, 'nutzer': 'chef@beispiel.ch' if kern else '', 'heute': heute, 'personen': ['Anna', 'Ben', 'Cem', 'Dora', 'Eva'],
         'schichten': ['Logistik', 'HQ', 'Aussenlager 1', 'Aussenlager 2'], 'arten': ['Frei', 'Ferien'],
         'wochen': [woche('2026-11-30', 49, 0), woche('2026-12-07', 50, 7), woche('2026-12-14', 51, 14)],
         'infos': ['Brocki immer scannen'], 'links': [{'titel': 'Handbuch', 'url': 'https://example.org/h', 'text': 'Abläufe', 'kern': False}],
         'wissen': [{'titel': 'Türcode HQ', 'inhalt': 'Beispiel 0000', 'verdeckt': True, 'kern': False}, {'titel': 'WLAN', 'inhalt': 'Netz Beispiel', 'verdeckt': False, 'kern': False}],
         'wuensche': [{'id': 'W-1', 'am': '02.12.2026 09:00', 'person': 'Anna', 'art': 'Ferien', 'von': '2026-12-14', 'bis': '2026-12-16', 'halb': False, 'bemerkung': 'Skiferien', 'status': 'Offen', 'antwort': ''}]}
    if kern:
        d.update({'fehltage': [{'zeile': 5, 'person': 'Cem', 'von': '2026-12-04', 'bis': '2026-12-04', 'grund': 'Ferien', 'halb': False}, {'zeile': 6, 'person': 'Ben', 'von': '2026-11-02', 'bis': '2026-11-03', 'grund': 'Frei', 'halb': False}],
                  'ersatz': [{'zeile': 5, 'datum': '2026-12-08', 'schicht': 'HQ', 'person': 'Eva', 'bemerkung': 'Zusatz', 'halb': False}],
                  'pensen': [['Person', 'Montag', 'FTE geplant'], ['Anna', '1,0', '0,4']], 'sheetUrl': 'https://example.org/sheet'})
    return """<script>
window.CALLS = []; window.DATEN = %s; window.FRAGE = true; window.KAPUTT = 0;
const API = {
  start: (n) => { if (KAPUTT > 0) { KAPUTT--; throw new Error('Netz weg'); } return JSON.parse(JSON.stringify(DATEN)); },
  fehltagSpeichern: (p, b) => { if (!p.person) throw new Error('Bitte eine Person wählen.'); if (p.bis && p.bis > '2027-01-15' && !b) return {frage: 'Die Abwesenheit dauert 366 Tage. Trotzdem eintragen?'};
    DATEN.fehltage.push({zeile: 9, person: p.person, von: p.von, bis: p.bis || p.von, grund: p.grund, halb: p.halb}); return {ok: true, meldung: 'Fehltag eingetragen. Jetzt offen: 07.12. HQ.', daten: API.start()}; },
  ersatzSpeichern: (p, b) => { DATEN.ersatz.push({zeile: 9, datum: p.datum, schicht: p.schicht, person: p.person, bemerkung: p.bemerkung, halb: p.halb}); return {ok: true, meldung: 'eingetragen', daten: API.start()}; },
  aenderungLoeschen: (art, z) => { if (art === 'fehltag') DATEN.fehltage = DATEN.fehltage.filter(x => x.zeile !== z); else DATEN.ersatz = DATEN.ersatz.filter(x => x.zeile !== z); return {ok: true, meldung: 'Eintrag gelöscht.', daten: API.start()}; },
  wunschSenden: (p) => { if (!p.von) throw new Error('Bitte ein gültiges Datum bei «Von» eintragen.'); DATEN.wuensche.unshift({id: 'W-2', am: '', person: p.person, art: p.grund, von: p.von, bis: p.bis || p.von, halb: p.halb, bemerkung: p.bemerkung, status: 'Offen', antwort: ''}); return {ok: true, meldung: 'Wunsch gesendet.', daten: API.start()}; },
  wunschZurueckziehen: (id) => { DATEN.wuensche.filter(w => w.id === id)[0].status = 'Zurückgezogen'; return {ok: true, meldung: 'Wunsch zurückgezogen.', daten: API.start()}; },
  wunschEntscheiden: (id, e, a) => { const w = DATEN.wuensche.filter(w => w.id === id)[0]; w.status = e; w.antwort = a; return {ok: true, meldung: 'Angenommen und als Fehltag eingetragen.', daten: API.start()}; },
};
window.google = {script: {get run() { return (function mk(ok, ko) { return new Proxy({}, {get: (t, k) => {
  if (k === 'withSuccessHandler') return (f) => mk(f, ko);
  if (k === 'withFailureHandler') return (f) => mk(ok, f);
  return (...a) => { CALLS.push([k, a]); setTimeout(() => { try { ok(API[k](...a)); } catch (e) { ko(e); } }, 5); };
}}); })(null, null); }}};
</script>""" % json.dumps(d)

fehler = []
def check(name, cond):
    print(('OK   ' if cond else 'FAIL ') + name)
    if not cond: fehler.append(name)
def seite(b, kern, breit, vor=''):
    pg = b.new_page(viewport={'width': breit, 'height': 900})
    pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    return oeffne(pg, HTML.replace('<script>', mock(kern) + vor + '<script>', 1))
def oeffne(pg, html):
    # eigene Adresse statt about:blank, damit localStorage wie im Betrieb funktioniert
    pg.route('http://ops.test/', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=html))
    pg.goto('http://ops.test/')
    pg.wait_for_function("document.getElementById('busy').style.display === 'none' && document.getElementById('woche').children.length > 0")
    return pg
def ruhig(pg): pg.wait_for_function("document.getElementById('busy').style.display === 'none'")
def bild(pg, name):
    if BILD: pg.screenshot(path=os.path.join(BILD, name + '.png'), full_page=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    # ---------- Team, Handy ----------
    pg = seite(b, False, 390)
    check('Team: Woche KW 49 mit «diese Woche»', 'KW 49 (diese Woche)' in pg.inner_text('#wTitel'))
    check('Team: Tabs Woche, Wünsche, Infos', pg.inner_text('#nav').split() == ['WOCHE', 'WÜNSCHE', 'INFOS'] or [x.strip().lower() for x in pg.inner_text('#nav').split('\n') if x.strip()] == ['woche', 'wünsche', 'infos'])
    check('Team: keine Planungsknöpfe', pg.locator('[data-a="fehltagNeu"]:visible, [data-a="ersatzNeu"]:visible, #chipModus:visible').count() == 0)
    check('Team: Abwesende ohne Grund', 'Abwesend: Cem' in pg.inner_text('#woche') and 'Ferien' not in pg.inner_text('#woche'))
    check('Team: Neue Infos sichtbar', 'Brocki immer scannen' in pg.inner_text('#infos'))
    check('Team: heute markiert', pg.locator('.tagbox.heute .tkopf').inner_text().startswith('Donnerstag 03.12.'))
    check('Team: offene Schicht markiert', pg.locator('.zelle.offen').count() == 2 and pg.locator('#offenHinweis').is_hidden())
    pg.click('#chipName'); pg.click('[data-a="nameSetz"][data-v="Anna"]'); ruhig(pg)
    check('Name gewählt und gemerkt', pg.inner_text('#chipName') == 'Anna' and pg.evaluate("localStorage.getItem('ops.name')") == '"Anna"')
    check('eigene Schichten grün', pg.locator('.zelle.mein').count() == 5)
    check('Meine nächsten Schichten ab heute', 'Do 03.12. Aussenlager 1' in pg.inner_text('#meine') and 'Mi 02.12.' not in pg.inner_text('#meine'))
    bild(pg, 'ops_team_handy')
    pg.click('[data-a="vor"]')
    check('nächste Woche', 'KW 50' in pg.inner_text('#wTitel') and pg.is_visible('#btnHeute'))
    pg.click('#btnHeute'); check('zurück zu dieser Woche', 'KW 49' in pg.inner_text('#wTitel') and pg.is_hidden('#btnHeute'))
    check('Aufgaben sind am Anfang ausgeblendet', pg.locator('.auf:visible').count() == 0)
    pg.click('#btnAuf'); check('Aufgaben einblenden', pg.locator('.auf:visible').count() > 0)
    pg.click('#btnAuf'); check('Aufgaben ausblenden', pg.locator('.auf:visible').count() == 0)
    # Wünsche
    pg.click('[data-a="tab"][data-v="wuensche"]')
    check('Wunsch-Formular und eigene Wünsche', pg.is_visible('#wVon') and 'Ferien' in pg.inner_text('#wuensche') and 'OFFEN' in pg.inner_text('#wuensche').upper())
    pg.click('[data-a="wSenden"]'); pg.wait_for_selector('#wFehler:not([hidden])')
    check('Wunsch ohne Datum: Fehler im Formular', 'gültiges Datum' in pg.inner_text('#wFehler'))
    pg.click('[data-a="wArt"][data-v="Ferien"]'); pg.fill('#wVon', '2026-12-21'); pg.fill('#wBis', '2026-12-23'); pg.fill('#wBem', 'Familie')
    pg.click('[data-a="wSenden"]'); pg.wait_for_function("CALLS.some(c => c[0] === 'wunschSenden' && c[1][0].von === '2026-12-21')"); ruhig(pg)
    c = pg.evaluate("CALLS.filter(c => c[0] === 'wunschSenden').pop()[1]")
    check('Wunsch gesendet mit Name, Art, Daten', c[0] == {'person': 'Anna', 'grund': 'Ferien', 'von': '2026-12-21', 'bis': '2026-12-23', 'halb': False, 'bemerkung': 'Familie'} and c[1:] == ['Anna', 'de'])
    check('Formular nach dem Senden leer, Wunsch in der Liste', pg.input_value('#wVon') == '' and 'Mo 21.12. bis Mi 23.12.' in pg.inner_text('#wuensche'))
    pg.click('[data-a="wWeg"] >> nth=0'); ruhig(pg)
    check('Wunsch zurückgezogen', 'ZURÜCKGEZOGEN' in pg.inner_text('#wuensche').upper())
    # Infos
    pg.click('[data-a="tab"][data-v="links"]')
    check('Infos: Türcode verdeckt, WLAN offen, Link da', 'Beispiel 0000' not in pg.inner_text('#links') and 'Netz Beispiel' in pg.inner_text('#links') and pg.get_attribute('#links a', 'href') == 'https://example.org/h')
    pg.click('[data-a="zeig"]'); check('Anzeigen zeigt den Wert', 'Beispiel 0000' in pg.inner_text('#links'))
    pg.click('[data-a="zeig"]'); check('Verbergen', 'Beispiel 0000' not in pg.inner_text('#links'))
    bild(pg, 'ops_team_infos')
    check('Team: keine Skriptfehler', pg.errs == [])
    # ---------- Kernteam, Desktop ----------
    pg = seite(b, True, 1280)
    check('Planung: Tabs', [x.strip().upper() for x in pg.inner_text('#nav').split('\n') if x.strip()][:1] == ['WOCHE'] and pg.locator('#nav .chip').count() == 4)
    check('Planung: Wunsch-Zähler', pg.inner_text('#nav .zahl') == '1')
    check('Planung: offene Schichten ab heute', '1 offene Schicht ab heute' in pg.inner_text('#offenHinweis') or 'offene Schichten ab heute' in pg.inner_text('#offenHinweis'))
    check('Planung: Grund sichtbar', 'Cem – Ferien' in pg.inner_text('#woche'))
    pos = pg.evaluate("Array.from(document.querySelectorAll('.tagbox')).map(t => Array.from(t.children).map(c => Math.round(c.getBoundingClientRect().top)))")
    check('Raster: Schichten in allen fünf Tagen auf gleicher Höhe', len(pos) == 5 and all(z == pos[0] for z in pos) and pos[0] == sorted(pos[0]))
    lx = pg.evaluate("Array.from(document.querySelectorAll('.tkopf')).map(c => Math.round(c.getBoundingClientRect().left))")
    check('Raster: fünf Spalten nebeneinander', lx == sorted(lx) and len(set(lx)) == 5)
    bild(pg, 'ops_planung_desktop')
    # Ersatz aus der Zelle
    check('Planung: keine Knöpfe in den Karten, zwei Knöpfe oben, kein Name-Chip', pg.locator('#woche button').count() == 0 and pg.is_visible('#btnFehltag') and pg.is_visible('#btnPerson') and pg.is_hidden('#chipName'))
    pg.click('#btnPerson'); check('+ Person oben: leerer Dialog', pg.input_value('#dDatum') == '' and pg.input_value('#dSchicht') == ''); pg.click('[data-a="zu"]')
    pg.click('.tagbox:nth-child(5) .zelle.offen')
    check('Ersatz-Dialog vorbelegt', pg.input_value('#dDatum') == '2026-12-04' and pg.input_value('#dSchicht') == 'HQ' and pg.input_value('#dBem') == 'Ersatz für Cem')
    pg.select_option('#dPerson', 'Eva'); pg.click('#dSenden'); pg.wait_for_function("CALLS.some(c => c[0] === 'ersatzSpeichern')"); ruhig(pg)
    c = pg.evaluate("CALLS.filter(c => c[0] === 'ersatzSpeichern').pop()[1]")
    check('Ersatz gesendet', c[0] == {'datum': '2026-12-04', 'schicht': 'HQ', 'person': 'Eva', 'bemerkung': 'Ersatz für Cem', 'halb': False} and c[1] is False)
    check('Dialog zu, Meldung', pg.evaluate("document.getElementById('dlg').style.display") == 'none' and pg.is_visible('#toast'))
    # Fehltag mit Rückfrage (falsches Jahr)
    pg.click('.tagbox:nth-child(1) [data-a="fehltagNeu"]')
    check('Fehltag-Dialog mit Datum des Tages', pg.input_value('#dVon') == '2026-11-30')
    pg.click('#dSenden'); pg.wait_for_selector('#dFehler:not([hidden])')
    check('Fehler bleibt im Dialog, Eingaben bleiben', 'Person wählen' in pg.inner_text('#dFehler') and pg.input_value('#dVon') == '2026-11-30')
    pg.select_option('#dPerson', 'Ben'); pg.fill('#dVon', '2026-12-07'); pg.fill('#dBis', '2027-12-07'); pg.click('[data-a="grund"][data-v="Frei"]')
    pg.click('#dSenden'); pg.wait_for_selector('[data-a="frageJa"]')
    check('Rückfrage bei 366 Tagen', '366 Tage' in pg.inner_text('#dFehler') and pg.is_hidden('#dSenden'))
    bild(pg, 'ops_rueckfrage')
    pg.click('[data-a="frageNein"]')
    check('Nein: zurück ins Formular', pg.is_hidden('#dFehler') and pg.is_visible('#dSenden') and pg.input_value('#dBis') == '2027-12-07')
    pg.fill('#dBis', ''); pg.click('#dSenden'); pg.wait_for_function("CALLS.filter(c => c[0] === 'fehltagSpeichern').length === 3"); ruhig(pg)
    c = pg.evaluate("CALLS.filter(c => c[0] === 'fehltagSpeichern').pop()[1]")
    check('Fehltag gesendet', c[0] == {'person': 'Ben', 'von': '2026-12-07', 'bis': '', 'grund': 'Frei', 'halb': False} and c[1] is False)
    check('Meldung nennt offene Schicht', 'Jetzt offen: 07.12. HQ' in pg.inner_text('#toast'))
    # Rückfrage mit Ja
    pg.click('.tagbox:nth-child(2) [data-a="fehltagNeu"]'); pg.select_option('#dPerson', 'Dora'); pg.fill('#dBis', '2027-06-01'); pg.click('#dSenden'); pg.wait_for_selector('[data-a="frageJa"]')
    pg.click('[data-a="frageJa"]'); pg.wait_for_function("CALLS.filter(c => c[0] === 'fehltagSpeichern').pop()[1][1] === true"); ruhig(pg)
    check('Ja: zweiter Aufruf mit Bestätigung', pg.evaluate("document.getElementById('dlg').style.display") == 'none')
    # Änderungen
    pg.click('[data-a="tab"][data-v="aenderungen"]')
    t = pg.inner_text('#aenderungen')
    check('Änderungen: ab heute, vergangene verborgen', 'Cem' in t and 'Mo 02.11.' not in t and 'Eva' in t)
    pg.click('[data-a="vergangen"]'); check('Vergangene zeigen', 'Mo 02.11. bis Di 03.11.' in pg.inner_text('#aenderungen'))
    bild(pg, 'ops_aenderungen')
    pg.click('[data-a="loeschen"][data-art="fehltag"][data-z="5"]')
    check('Löschen fragt nach', 'EINTRAG LÖSCHEN?' in pg.inner_text('#dlgBox').upper() and 'Cem' in pg.inner_text('#dlgBox'))
    pg.click('[data-a="loeschenJa"]'); pg.wait_for_function("CALLS.some(c => c[0] === 'aenderungLoeschen')"); ruhig(pg)
    c = pg.evaluate("CALLS.filter(c => c[0] === 'aenderungLoeschen').pop()[1]")
    check('Löschen sendet Zeile und Erwartung', c[:3] == ['fehltag', 5, {'person': 'Cem', 'von': '2026-12-04'}] and 'Fr 04.12.' not in pg.inner_text('#aenderungen').split('ERSATZ')[0])
    # Wünsche entscheiden
    pg.click('[data-a="tab"][data-v="wuensche"]')
    check('Offener Wunsch mit betroffenen Schichten', 'Betrifft: Mo 14.12. Aussenlager 1, Di 15.12. Aussenlager 1, Mi 16.12. Aussenlager 1' in pg.inner_text('#wuensche'))
    bild(pg, 'ops_wuensche_kern')
    pg.click('[data-a="wunschJa"]'); pg.fill('#dAntwort', 'Viel Spass'); pg.click('#dSenden'); pg.wait_for_function("CALLS.some(c => c[0] === 'wunschEntscheiden')"); ruhig(pg)
    c = pg.evaluate("CALLS.filter(c => c[0] === 'wunschEntscheiden').pop()[1]")
    check('Annahme gesendet', c[:4] == ['W-1', 'Angenommen', 'Viel Spass', False] and 'Keine offenen Wünsche' in pg.inner_text('#wuensche') and pg.locator('#nav .zahl').count() == 0)
    # Pensen, Infos, Umschalten
    check('Planung: vier Tabs', pg.locator('#nav .chip').count() == 4)
    pg.click('[data-a="tab"][data-v="links"]'); check('Pensen-Tabelle unter Infos', pg.locator('table.p:visible tr').count() == 2)
    check('Hinweis fürs Kernteam zu den Tabs', 'Tab INFOS' in pg.inner_text('#links') and 'Tab LINKS' in pg.inner_text('#links'))
    pg.click('#chipModus')
    check('Team-Ansicht als Vorschau', pg.inner_text('#chipModus') == 'Team-Ansicht' and pg.locator('#nav .chip').count() == 3 and 'Tab INFOS' not in pg.inner_text('#links'))
    check('Kernteam: keine Skriptfehler', pg.errs == [])
    # ---------- Netzfehler beim Laden: zweiter Versuch ----------
    pg = seite(b, False, 390, vor='<script>KAPUTT = 1;</script>')
    check('Laden: ein Fehler wird still wiederholt', 'KW 49' in pg.inner_text('#wTitel') and pg.is_hidden('#fehlerOben') and pg.evaluate("CALLS.filter(c => c[0] === 'start').length") == 2)
    pg.evaluate("KAPUTT = 5"); pg.click('[data-a="laden"]'); pg.wait_for_selector('#fehlerOben:not([hidden])')
    check('Laden: dauerhafter Fehler wird gezeigt, Plan bleibt stehen', 'Netz weg' in pg.inner_text('#fehlerOben') and pg.locator('.zelle').count() == 20)
    # ---------- Wochenende: nächste Woche ----------
    pg = b.new_page(viewport={'width': 390, 'height': 900})
    oeffne(pg, HTML.replace('<script>', mock(False).replace('"heute": "2026-12-03"', '"heute": "2026-12-05"') + '<script>', 1))
    check('Samstag: Start in der nächsten Woche', 'KW 50' in pg.inner_text('#wTitel'))
    # ---------- Englisch ----------
    pg = seite(b, True, 1280)
    pg.click('#chipLg'); 
    check('EN: Tabs, Knöpfe, Wochentage', [x.strip().upper() for x in pg.inner_text('#nav').split('\n') if x.strip()][0] == 'WEEK' and pg.inner_text('#chipLg') == 'DE' and 'Thursday 03.12.' in pg.inner_text('#woche') and 'Week 49 (this week)' in pg.inner_text('#wTitel'))
    check('EN: Kalendertexte', '+ Absence' in pg.inner_text('#planKnoepfe') and 'Open' in pg.inner_text('.zelle.offen .wer') and 'Absent: Cem' in pg.inner_text('#woche') and pg.inner_text('#chipModus') == 'Planning')
    pg.click('#btnAuf')
    check('EN: Inhalte aus dem Sheet bleiben', 'Inventarisierung' in pg.inner_text('#woche') and 'Aussenlager 1'.upper() in pg.inner_text('#woche').upper())
    check('EN: Sprache gemerkt', pg.evaluate("localStorage.getItem('ops.lg')") == '"en"')
    pg.click('.tagbox:nth-child(2) [data-a="fehltagNeu"]')
    check('EN: Dialog', 'ADD ABSENCE' in pg.inner_text('#dlgBox').upper() and 'Half day' in pg.inner_text('#dlgBox') and 'Day off' in pg.inner_text('#dlgBox'))
    pg.click('[data-a="grund"][data-v="Frei"]'); pg.select_option('#dPerson', 'Ben'); pg.click('#dSenden'); pg.wait_for_function("CALLS.some(c => c[0] === 'fehltagSpeichern')"); ruhig(pg)
    c = pg.evaluate("CALLS.filter(c => c[0] === 'fehltagSpeichern').pop()[1]")
    check('EN: Grund wird deutsch gespeichert, Sprache geht an den Server', c[0]['grund'] == 'Frei' and c[3] == 'en')
    pg.click('[data-a="tab"][data-v="wuensche"]')
    check('EN: Wünsche', 'OPEN REQUESTS' in pg.inner_text('#wuensche').upper() and 'Holiday' in pg.inner_text('#wuensche') and 'Affects: Mon 14.12.' in pg.inner_text('#wuensche'))
    pg.click('[data-a="tab"][data-v="links"]'); pg.click('[data-a="zeig"]')
    check('EN: Anzeigen und Verbergen', 'Beispiel 0000' in pg.inner_text('#links') and pg.inner_text('[data-a="zeig"]') == 'Hide')
    pg.click('#chipLg'); check('zurück auf Deutsch', 'GUT ZU WISSEN' in pg.inner_text('#links').upper() and pg.inner_text('#chipLg') == 'EN')
    pg.reload(); pg.wait_for_function("document.getElementById('woche').children.length > 0")
    check('EN/DE: keine Skriptfehler', pg.errs == [])
    pg = seite(b, False, 390, vor="<script>localStorage.setItem('ops.lg', '\"en\"'); localStorage.setItem('ops.name', '\"Anna\"');</script>")
    check('EN beim Start, Team am Handy', 'MY NEXT SHIFTS, ANNA' in pg.inner_text('#meine').upper() and 'Thu 03.12. Aussenlager 1' in pg.inner_text('#meine') and pg.evaluate("CALLS[0][1]") == ['Anna', 'en'])
    bild(pg, 'ops_team_handy_en')
    b.close()
print('\n%d Fehler' % len(fehler) if fehler else '\nAlles OK')
sys.exit(1 if fehler else 0)
