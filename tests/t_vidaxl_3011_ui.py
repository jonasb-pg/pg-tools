import os; os.chdir(os.path.dirname(os.path.abspath(__file__)))
"""vidaXL Erfassung, Umbau 30.11.2026: schnelle Wiederholung der Suche, sichtbarer Stand, Entwurf übersteht das Neuladen.
Die Testseite entsteht aus den geprüften Teilen des echten Index.html (apps/vidaxl/teile) plus dem Umbau (apps/vidaxl/umbau_3011.py).
Der Server ist eine Attrappe: Jeder Aufruf wird gesammelt und vom Test beantwortet, liegen gelassen oder abgelehnt. Erfundene Daten."""
import json, sys
sys.path.insert(0, '../apps/vidaxl')
from bau_test import seite
from playwright.sync_api import sync_playwright
STUB = """<script>
window.SRV = { rufe: [] };
window.google = { script: { run: (function () {
  function runner(ok, fail) { return new Proxy({}, { get: function (_, name) {
    if (name === 'withSuccessHandler') return function (f) { return runner(f, fail); };
    if (name === 'withFailureHandler') return function (f) { return runner(ok, f); };
    return function () { var a = Array.prototype.slice.call(arguments); var r = { fn: name, args: a, ok: ok, fail: fail, offen: true };
      SRV.rufe.push(r);
      if (name === 'getBootstrap') setTimeout(function () { r.offen = false; ok({ config: { ONLINE_AB_CHF: 200 }, rule: '', warnungen: [], user: 'test@example.org',
        lagerorte: [{ code: 'P-01', typ: 'Lager', name: '' }, { code: 'ON-01', typ: 'Online', name: '' }] }); }, 5);
      if (name === 'clientLog' || name === 'matchCheck') setTimeout(function () { r.offen = false; ok(name === 'matchCheck' ? { treffer: [], warnung: '' } : true); }, 5);
    }; } }); }
  return runner(function () {}, function () {});
})() } };
function antworte(fn, i, wert) { var l = SRV.rufe.filter(function (r) { return r.fn === fn; }); var r = l[i < 0 ? l.length + i : i]; r.offen = false; r.ok(wert); }
function lehneAb(fn, i, text) { var l = SRV.rufe.filter(function (r) { return r.fn === fn; }); var r = l[i < 0 ? l.length + i : i]; r.offen = false; r.fail(new Error(text)); }
function zahl(fn) { return SRV.rufe.filter(function (r) { return r.fn === fn; }).length; }
function logs() { return SRV.rufe.filter(function (r) { return r.fn === 'clientLog'; }).map(function (r) { return r.args[0] + ' # ' + String(r.args[1]).split(' | Mozilla')[0]; }); }
</script>"""
PROD = {'code': {'raw': '136609', 'type': 'sku', 'ean': '', 'sku': '136609'}, 'found': True, 'previous': [], 'matchmaker': [],
        'product': {'sku': '136609', 'ean': '', 'name': 'vidaXL Teppich Waschbar 80x150 cm', 'price': 36, 'currency': 'CHF', 'link': '', 'image': '', 'category': 'Teppiche', 'brand': 'vidaXL', 'source': 'vidaxl.ch', 'verified': True}}
NIX = {'code': {'raw': '999001', 'type': 'sku', 'ean': '', 'sku': '999001'}, 'found': False, 'previous': [], 'matchmaker': [], 'candidates': []}
fehler = 0
def ok(b, m):
    global fehler
    print('ok' if b else 'FEHLER', m); fehler += 0 if b else 1
with sync_playwright() as p:
    b = p.chromium.launch()
    def neu_seite(neu=True, kurz=True):
        ctx = b.new_context(viewport={'width': 420, 'height': 800}); pg = ctx.new_page(); pg.err = []
        pg.on('pageerror', lambda e: pg.err.append(str(e)[:200]))
        html = seite(neu).replace('<head>', '<head>' + STUB, 1)
        pg.route('http://vx.test/', lambda r: r.fulfill(body=html, content_type='text/html; charset=utf-8'))
        pg.add_init_script("try{ if(!localStorage.getItem('vx.name')) localStorage.setItem('vx.name','\"SW\"'); }catch(e){}")
        pg.goto('http://vx.test/'); pg.wait_for_timeout(120)
        if neu and kurz: pg.evaluate("SUCHE_WARTEN_MS.splice(0, 3, 300, 300, 500)")
        return pg
    def suche(pg, sku):
        pg.fill('#skuInput', sku); pg.click('#btnSearch'); pg.wait_for_timeout(60)
    def lade_neu(pg, kurz=True):
        pg.reload(); pg.wait_for_timeout(150)
        if kurz: pg.evaluate("SUCHE_WARTEN_MS.splice(0, 3, 300, 300, 500)")
    stand = lambda pg: pg.evaluate("(function(){var e=document.getElementById('suchStatus');return e.hidden?'':e.textContent})()")

    # 1) normale Suche
    pg = neu_seite()
    suche(pg, '136609')
    ok(pg.evaluate("zahl('lookupProduct')") == 1 and stand(pg).startswith('Suche läuft') and pg.inner_text('#btnSearch') == 'Suche …', 'Suche: ein Aufruf, «Suche läuft …» sichtbar, Knopf zeigt «Suche …»')
    pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(80)
    ok(pg.locator('#productCard').count() == 1 and stand(pg) == '' and not pg.locator('#btnWeiter').is_hidden() and pg.evaluate("logs().length") == 0, 'Antwort: Produkt steht da, Stand weg, «Weiter» da, kein Protokolleintrag')
    # Enter doppelt → eine Suche
    pg2 = neu_seite(); pg2.fill('#skuInput', '136609'); pg2.evaluate("submitSku(); submitSku(); skuEnter();")
    ok(pg2.evaluate("zahl('lookupProduct')") == 1, 'dieselbe Suche dreimal ausgelöst: ein Aufruf')

    # 2) Antwort geht verloren: zweiter Versuch von selbst, dessen Antwort gilt
    pg = neu_seite(); suche(pg, '136609'); pg.wait_for_timeout(380)
    ok(pg.evaluate("zahl('lookupProduct')") == 2 and 'Zweiter Versuch' in stand(pg) and 'nicht neu laden' in stand(pg), 'keine Antwort: zweiter Versuch läuft von selbst, Stand sagt es')
    pg.evaluate("antworte('lookupProduct', 1, %s)" % json.dumps(PROD)); pg.wait_for_timeout(80)
    l = pg.evaluate("logs()")
    ok(pg.locator('#productCard').count() == 1 and any(x.startswith('Versuch 2 # 136609') for x in l) and any(x.startswith('Antwort # 136609 | von Versuch 2 von 2') for x in l), 'Antwort des zweiten Versuchs gilt; beides steht im Protokoll')
    html_vor = pg.inner_html('#skuResult'); pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(NIX)); pg.wait_for_timeout(450)
    ok(pg.inner_html('#skuResult') == html_vor and pg.evaluate("zahl('lookupProduct')") == 2 and stand(pg) == '', 'späte Antwort des ersten Versuchs ändert nichts mehr, kein dritter Versuch')
    # 3) erster Versuch antwortet doch noch, während der zweite läuft
    pg = neu_seite(); suche(pg, '136609'); pg.wait_for_timeout(380)
    pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(80)
    ok(pg.locator('#productCard').count() == 1 and any('von Versuch 1 von 2' in x for x in pg.evaluate("logs()")), 'antwortet der erste Versuch zuerst, gilt er')
    # 4) gar keine Antwort: drei Versuche, dann Meldung
    pg = neu_seite(); suche(pg, '136609'); pg.wait_for_timeout(1350)
    ok(pg.evaluate("zahl('lookupProduct')") == 3 and 'Keine Antwort vom Server' in pg.inner_text('#skuResult') and stand(pg) == '' and pg.inner_text('#btnSearch') == 'Suchen', 'nie eine Antwort: drei Versuche, dann Meldung und Knopf wieder frei')
    ok(any(x.startswith('Keine Antwort # 136609 | 3 Versuche') for x in pg.evaluate("logs()")), '«Keine Antwort» steht mit drei Versuchen im Protokoll')
    pg.click('#skuResult button'); pg.wait_for_timeout(60)
    ok(pg.evaluate("zahl('lookupProduct')") == 4, '«Nochmals versuchen» startet eine neue Suche')
    pg.evaluate("antworte('lookupProduct', 1, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60)
    ok(pg.locator('#productCard').count() == 0, 'Antwort einer aufgegebenen Suche wird verworfen')
    # 5) Netzfehler: nächster Versuch kurz darauf; drei Fehler → Meldung
    pg = neu_seite(kurz=False); suche(pg, '136609')
    pg.evaluate("lehneAb('lookupProduct', 0, 'NetworkError: Verbindungsfehler aufgrund von HTTP 0')"); pg.wait_for_timeout(950)
    ok(pg.evaluate("zahl('lookupProduct')") == 2 and pg.locator('#skuResult .error').count() == 0, 'Netzfehler beim ersten Versuch: keine Meldung, zweiter Versuch nach kurzer Pause')
    pg.evaluate("antworte('lookupProduct', 1, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60)
    ok(pg.locator('#productCard').count() == 1, 'zweiter Versuch nach Netzfehler bringt das Produkt')
    pg = neu_seite(kurz=False); suche(pg, '136609')
    for i in range(3):
        pg.evaluate("lehneAb('lookupProduct', %d, 'kaputt')" % i); pg.wait_for_timeout(950)
    ok(pg.evaluate("zahl('lookupProduct')") == 3 and 'Suche fehlgeschlagen: kaputt' in pg.inner_text('#skuResult') and stand(pg) == '', 'drei Fehler: Meldung «Suche fehlgeschlagen»')
    # 6) Fehler beim Anzeigen wird nicht mehr verschluckt
    pg = neu_seite(); pg.evaluate("window.renderProductAlt = renderProduct; renderProduct = function () { throw new Error('Testfehler'); }; 0")
    suche(pg, '136609'); pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60)
    ok('Testfehler' in pg.inner_text('#skuResult') and any(x.startswith('Anzeigefehler') for x in pg.evaluate("logs()")), 'Fehler beim Anzeigen: Meldung und Protokoll statt leerer Anzeige')

    # 7) Entwurf: Produkt steht, neu laden
    pg = neu_seite(); suche(pg, '136609'); pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60)
    lade_neu(pg)
    ok(pg.input_value('#skuInput') == '136609' and 'Teppich Waschbar' in pg.inner_text('#productCard') and 'CHF 36.00' in pg.inner_text('#productCard') and not pg.locator('#btnWeiter').is_hidden(), 'neu geladen mit Produkt: SKU, Produkt, Preis und «Weiter» stehen wieder da')
    ok(pg.evaluate("zahl('lookupProduct')") == 0 and any(x.startswith('Neu geladen # 136609 | Stand: Produkt') for x in pg.evaluate("logs()")) and 'Wiederhergestellt' in pg.inner_text('#toast'), 'ohne neue Suche; Hinweis «Wiederhergestellt» und Protokoll «Neu geladen»')
    pg.click('#btnWeiter'); pg.wait_for_timeout(60)
    ok(pg.evaluate("screen") == 'entscheid' and pg.locator('#entscheidBar button.big').count() == 5, '«Weiter» führt nach dem Wiederherstellen zum Entscheid')
    # 8) neu laden auf dem Entscheid-Screen, dann speichern
    lade_neu(pg)
    ok(pg.evaluate("screen") == 'entscheid' and 'Teppich Waschbar' in pg.inner_text('#triageHead'), 'neu geladen auf dem Entscheid: wieder auf dem Entscheid mit dem Produkt')
    pg.click("#entscheidBar button[data-key='1']"); pg.wait_for_timeout(60)
    s = pg.evaluate("SRV.rufe.filter(function(r){return r.fn==='saveItem'}).map(function(r){return r.args[0]})")
    ok(len(s) == 1 and s[0]['sku'] == '136609' and s[0]['name'] == 'vidaXL Teppich Waschbar 80x150 cm' and s[0]['price'] == 36 and s[0]['entscheid'] == 'Stationär' and s[0]['lagerort'] == 'P-01' and s[0]['verified'] is True and s[0]['von'] == 'SW', 'Speichern nach dem Wiederherstellen: ein Aufruf mit den richtigen Daten')
    ok(pg.evaluate("localStorage.getItem('vx.entwurf')") == 'null' and pg.input_value('#skuInput') == '', 'nach dem Speichern ist der Entwurf leer')
    # Speichern unbeantwortet + neu laden → Hinweis; beantwortet → kein Hinweis
    lade_neu(pg)
    ok('lief noch ein Speichern' in pg.inner_text('#toast') and any(x.startswith('Neu geladen während Speichern # 136609') for x in pg.evaluate("logs()")) and pg.input_value('#skuInput') == '' and pg.evaluate("zahl('saveItem')") == 0, 'neu geladen während Speichern: Hinweis zum Nachsehen, kein zweites Speichern, Feld leer')
    lade_neu(pg)
    ok('Speichern' not in pg.inner_text('#toast') and pg.evaluate("logs().length") == 0, 'der Hinweis kommt nur einmal')
    suche(pg, '136609'); pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60); pg.click('#btnWeiter'); pg.wait_for_timeout(40); pg.click("#entscheidBar button[data-key='e']"); pg.wait_for_timeout(40)
    pg.evaluate("antworte('saveItem', 0, {ok:true,id:'VX-0999',entscheid:'Entsorgen',lagerort:'ENT'})"); pg.wait_for_timeout(60)
    ok('VX-0999 gespeichert' in pg.inner_text('#saveBanner') and pg.evaluate("localStorage.getItem('vx.speichert')") == 'null', 'Speichern beantwortet: Banner wie bisher, Merker gelöscht')
    lade_neu(pg)
    ok(pg.inner_text('#toast') == '' and pg.evaluate("logs().length") == 0 and pg.input_value('#skuInput') == '', 'neu geladen nach fertigem Speichern: nichts wiederhergestellt, kein Hinweis')

    # 9) Handeingabe: Bezeichnung getippt, noch nicht «Weiter»
    pg = neu_seite(); suche(pg, '999001'); pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(NIX)); pg.wait_for_timeout(80)
    pg.fill('#manualName', 'Gartenstuhl grün, 2er-Set'); pg.wait_for_timeout(30)
    lade_neu(pg)
    ok(pg.input_value('#skuInput') == '999001' and pg.locator('#manualName').count() == 1 and pg.input_value('#manualName') == 'Gartenstuhl grün, 2er-Set' and 'nicht gefunden' in pg.inner_text('#manualHint'), 'neu geladen in der Handeingabe: SKU und getippte Bezeichnung stehen wieder da')
    ok(any('Stand: Handeingabe' in x for x in pg.evaluate("logs()")), 'Protokoll nennt den Stand «Handeingabe»')
    pg.click('#btnWeiter'); pg.wait_for_timeout(60)
    ok('Gartenstuhl grün, 2er-Set' in pg.inner_text('#productCard') and pg.evaluate("zahl('matchCheck')") == 1, '«Weiter» übernimmt die Bezeichnung wie bisher (mit Matchmaker-Abgleich)')
    lade_neu(pg)
    ok('Gartenstuhl grün, 2er-Set' in pg.inner_text('#productCard') and pg.evaluate("item.manual") is True and pg.evaluate("item.product.sku") == '999001', 'neu geladen nach der Handeingabe: von Hand erfasstes Produkt steht wieder da')
    pg.click('#btnWeiter'); pg.wait_for_timeout(40); pg.click("#entscheidBar button[data-key='3']"); pg.wait_for_timeout(60)
    s = pg.evaluate("SRV.rufe.filter(function(r){return r.fn==='saveItem'}).map(function(r){return r.args[0]})")
    ok(len(s) == 1 and s[0]['sku'] == '999001' and s[0]['name'] == 'Gartenstuhl grün, 2er-Set' and s[0]['price'] is None and s[0]['entscheid'] == 'Spende', 'Speichern der Handeingabe nach dem Wiederherstellen stimmt')
    # Text statt SKU
    pg = neu_seite(); suche(pg, 'Lampe'); pg.fill('#manualName', 'Lampe Messing'); lade_neu(pg)
    ok(pg.input_value('#skuInput') == 'Lampe' and pg.input_value('#manualName') == 'Lampe Messing' and pg.locator('#manualHint').count() == 0 and pg.evaluate("zahl('lookupProduct')") == 0, 'Text im SKU-Feld: Handeingabe ohne SKU-Hinweis wird wiederhergestellt')

    # 10) neu laden während die Suche läuft → Suche startet von selbst
    pg = neu_seite(); suche(pg, '136609'); lade_neu(pg)
    ok(pg.input_value('#skuInput') == '136609' and pg.evaluate("zahl('lookupProduct')") == 1 and stand(pg).startswith('Suche läuft') and any('Stand: Suche lief' in x for x in pg.evaluate("logs()")), 'neu geladen während der Suche: SKU steht da, Suche läuft von selbst wieder')
    pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60)
    ok(pg.locator('#productCard').count() == 1, 'und bringt das Produkt')
    # 11) nur SKU getippt
    pg = neu_seite(); pg.fill('#skuInput', '4711'); pg.wait_for_timeout(30); lade_neu(pg)
    ok(pg.input_value('#skuInput') == '4711' and pg.evaluate("zahl('lookupProduct')") == 0, 'nur SKU getippt: steht wieder da, keine Suche von selbst')
    # 12) SKU geändert, während ein Produkt steht → Entwurf folgt
    pg = neu_seite(); suche(pg, '136609'); pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60)
    pg.fill('#skuInput', '13660'); pg.wait_for_timeout(30); lade_neu(pg)
    ok(pg.input_value('#skuInput') == '13660' and pg.locator('#productCard').count() == 0 and pg.locator('#btnWeiter').is_hidden(), 'SKU nach dem Fund geändert: nach dem Neuladen steht die neue SKU ohne altes Produkt')
    # «Falsches Produkt»: Anzeige geräumt, neue SKU getippt → nach dem Neuladen kein altes Produkt
    pg = neu_seite(); suche(pg, '136609'); pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60)
    pg.click('#skuResult .links button'); pg.wait_for_timeout(40); pg.fill('#skuInput', ''); pg.wait_for_timeout(30)
    ok(pg.evaluate("localStorage.getItem('vx.entwurf')") == 'null', '«Falsches Produkt» und Feld geleert: Entwurf ist leer')
    pg.fill('#skuInput', '555'); pg.wait_for_timeout(30); lade_neu(pg)
    ok(pg.input_value('#skuInput') == '555' and pg.locator('#productCard').count() == 0 and pg.evaluate("item.product") is None, '«Falsches Produkt», neue SKU getippt, neu geladen: nur die neue SKU, kein altes Produkt')
    # 13) alter Entwurf (über 30 Minuten) wird nicht geholt; kaputter Entwurf stört nicht
    pg = neu_seite(); suche(pg, '136609'); pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60)
    pg.evaluate("window.removeEventListener('pagehide', entwurfMerken); (function(){var e=JSON.parse(localStorage.getItem('vx.entwurf')); e.t=Date.now()-31*60000; localStorage.setItem('vx.entwurf', JSON.stringify(e)); entwurfMerken=function(){};})()")
    pg.evaluate("document.removeEventListener('input', entwurfMerken)"); lade_neu(pg)
    ok(pg.input_value('#skuInput') == '' and pg.locator('#productCard').count() == 0 and pg.evaluate("logs().length") == 0, 'Entwurf älter als 30 Minuten wird nicht wiederhergestellt')
    pg.evaluate("localStorage.setItem('vx.entwurf', '{kaputt')"); lade_neu(pg)
    ok(pg.input_value('#skuInput') == '' and not pg.err, 'kaputter Entwurf: App startet normal')
    # 14) Zurück vom Entscheid
    pg = neu_seite(); suche(pg, '136609'); pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60); pg.click('#btnWeiter'); pg.wait_for_timeout(40)
    pg.evaluate("back()"); pg.wait_for_timeout(80); lade_neu(pg)
    ok(pg.input_value('#skuInput') == '136609' and pg.locator('#productCard').count() == 0 and pg.evaluate("screen") == 'sku', 'nach «Zurück»: SKU steht da, kein Produkt (wie vor dem Neuladen)')

    # 15) Vergleich mit dem alten Stand: gleiche Speicherdaten, alter Stand ohne Wiederholung
    def ablauf(pg):
        suche(pg, '136609'); pg.evaluate("antworte('lookupProduct', 0, %s)" % json.dumps(PROD)); pg.wait_for_timeout(60); pg.click('#btnWeiter'); pg.wait_for_timeout(40)
        pg.click("#entscheidBar button[data-key='1']"); pg.wait_for_timeout(60)
        return pg.evaluate("SRV.rufe.filter(function(r){return r.fn==='saveItem'}).map(function(r){return r.args[0]})")
    a = ablauf(neu_seite(neu=False)); n = ablauf(neu_seite())
    ok(a == n and len(a) == 1, 'Speichern schickt genau dieselben Daten wie vor dem Umbau')
    alt = neu_seite(neu=False); suche(alt, '136609'); alt.wait_for_timeout(1500)
    ok(alt.evaluate("zahl('lookupProduct')") == 1 and alt.locator('#suchStatus').count() == 0, 'Gegenprobe alter Stand: keine Wiederholung in dieser Zeit, kein sichtbarer Stand')
    alle_fehler = [e for q in b.contexts for s in q.pages for e in getattr(s, 'err', [])]
    ok(not [e for e in alle_fehler if 'Testfehler' not in e], 'keine Skriptfehler ' + ' | '.join(alle_fehler[:3]))
    b.close()
print('FEHLER:', fehler); sys.exit(1 if fehler else 0)
