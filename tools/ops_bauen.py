#!/usr/bin/env python3
"""Baut die Oberflächen des Ops Tools 2 aus dem Mockup (docs/ops/ops-tool-mockup.html).

Das Mockup ist die eine Quelle für Aussehen und Bedienung. Hier wird nur die Datenschicht ausgetauscht:
statt Beispieldaten im Browser spricht die Seite mit dem Server (apps/ops/Code.gs).
  apps/ops/Index.html       Kernteam («Ops Tool», nur Pretty-Good-Konten)
  apps/ops-team/Index.html  Ops Team (öffentlicher Link, Anmeldung mit Name und PIN)
Lauf: python3 tools/ops_bauen.py
"""
import os, re
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(W + '/docs/ops/ops-tool-mockup.html', encoding='utf-8').read()

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (a[:70], s.count(a))
    s = s.replace(a, b)
def zeile(anfang, neu):
    """Ersetzt die ganze Zeile, die mit `anfang` beginnt."""
    global s
    i = s.index('\n' + anfang) + 1; j = s.index('\n', i)
    s = s[:i] + neu + s[j:]

s = re.sub(r'<title>.*?</title>\s*', '', s, count=1)
s = re.sub(r'<meta name="claude:[^>]*>\s*', '', s)
rep('<small>MOCKUP</small>', '')
rep('<div class="wrap" style="padding-block:0 24px"><button class="link muted klein" data-a="reset">Mockup neu starten</button></div>\n', '')
rep('placeholder="Mockup: 1111"', 'placeholder="PIN"')
rep("toast('Gesendet. Mail an das Kernteam (im Mockup wird nichts verschickt).');", "toast('Gesendet.');")

DATEN = r"""
/* ---------- Datenschicht: Server statt Beispieldaten (ersetzt beim Bauen, siehe tools/ops_bauen.py) ---------- */
var KOLL = ['personen', 'orte', 'schichten', 'std', 'plan', 'abw', 'todos', 'zuteil', 'erledigt', 'wuensche', 'news', 'infos', 'links', 'kontakt', 'rules', 'stunden', 'bezahlt', 'voll', 'mail'];
var SYNC = {}, VER = {}, LAEUFT = false, WARTET = false, GELADEN = false, TOK = '';
try { TOK = localStorage.getItem('opsTok') || ''; } catch (e) {}
function leer() { return { personen: [], orte: [], schichten: [], std: {}, plan: {}, abw: [], todos: [], zuteil: {}, erledigt: {}, wuensche: [], news: [], infos: [], links: [], kontakt: [], rules: [], stunden: [], bezahlt: {}, voll: 41, mail: '', ich: '' }; }
function srv() { return google.script.run; }
function meldung(e) { return String((e && e.message) || e).replace(/^(Exception|Error): /, ''); }
function eigenes() { return { stunden: S.stunden, wuensche: S.wuensche.filter(function (w) { return w.status === 'Offen'; }), todos: S.todos.filter(function (t) { return t.own; }), erl: S.erledigt }; }
function uebernehmen(r) {
  S = r.S; if (r.v) VER = r.v; aufraeumen(); GELADEN = true;
  if (kern()) KOLL.forEach(function (k) { SYNC[k] = JSON.stringify(S[k]); }); else SYNC = JSON.stringify(eigenes());
}
function offenes() { return kern() ? KOLL.some(function (k) { return JSON.stringify(S[k]) !== SYNC[k]; }) : JSON.stringify(eigenes()) !== SYNC; }
function fehlS(e) {
  LAEUFT = false; var m = meldung(e);
  if (!kern() && /neu anmelden/.test(m)) { TOK = ''; try { localStorage.removeItem('opsTok'); } catch (x) {} namenLaden(); return; }
  toast('Speichern fehlgeschlagen: ' + m);
}
function merken() {
  if (!GELADEN) return; if (LAEUFT) { WARTET = true; return; }
  if (kern()) {
    var a = {}, gesendet = {}, n = 0;
    KOLL.forEach(function (k) { var j = JSON.stringify(S[k]); if (j !== SYNC[k]) { a[k] = S[k]; gesendet[k] = j; n++; } });
    if (!n) return; LAEUFT = true;
    srv().withSuccessHandler(function (r) {
      LAEUFT = false;
      if (r.konflikt) { WARTET = false; uebernehmen(r); zu(); toast('Jemand hat gleichzeitig etwas geändert. Die Daten wurden neu geladen.'); zeichne(); return; }
      VER = r.v; Object.keys(gesendet).forEach(function (k) { SYNC[k] = gesendet[k]; });
      if (r.news && JSON.stringify(S.news) === gesendet.news) { S.news = r.news; SYNC.news = JSON.stringify(r.news); }
      if (WARTET) { WARTET = false; merken(); }
    }).withFailureHandler(fehlS).speichern(a, VER);
    return;
  }
  if (!TOK) return;
  var e = eigenes(), j = JSON.stringify(e); if (j === SYNC) return;
  var alt = JSON.parse(SYNC), p = {}, neu = {}, weg = [], hat = false;
  ['stunden', 'wuensche', 'todos'].forEach(function (k) { if (JSON.stringify(e[k]) !== JSON.stringify(alt[k])) p[k] = e[k]; });
  Object.keys(e.erl).forEach(function (k) { if (!alt.erl[k]) { neu[k] = e.erl[k]; hat = true; } });
  Object.keys(alt.erl).forEach(function (k) { if (!e.erl[k]) { weg.push(k); hat = true; } });
  if (hat) { p.erlNeu = neu; p.erlWeg = weg; }
  LAEUFT = true;
  srv().withSuccessHandler(function (r) {
    LAEUFT = false;
    if (WARTET) { WARTET = false; SYNC = j; merken(); return; }
    var offen = !$('dlg').hidden; uebernehmen(r); if (!offen) zeichne();
  }).withFailureHandler(fehlS).teamSpeichern(TOK, p);
}
function namenLaden() {
  srv().withSuccessHandler(function (r) { S = leer(); S.personen = r.namen.map(function (n) { return { name: n, aktiv: true, typ: 'pool' }; }); GELADEN = false; zu(); zeichne(); })
    .withFailureHandler(function (e) { $('main').innerHTML = '<div class="note">' + h(meldung(e)) + '</div>'; }).teamStart();
}
function starten() {
  S = leer(); try { LG = localStorage.getItem(KEY + 'lg') === 'en' ? 'en' : 'de'; } catch (e) {}
  ID = Date.now() * 1000 + Math.floor(Math.random() * 1000);     /* eindeutige IDs, auch wenn mehrere Geräte gleichzeitig eintragen */
  $('tName').textContent = kern() ? 'Ops Tool Kernteam' : 'Ops Team'; $('main').innerHTML = '<p class="muted">Lädt …</p>';
  var ok = function (r) { uebernehmen(r); zeichne(); }, nein = function (e) { $('main').innerHTML = '<div class="note">' + h(meldung(e)) + '</div>'; };
  if (kern()) srv().withSuccessHandler(ok).withFailureHandler(nein).laden();
  else if (TOK) srv().withSuccessHandler(ok).withFailureHandler(function () { TOK = ''; try { localStorage.removeItem('opsTok'); } catch (x) {} namenLaden(); }).teamLaden(TOK);
  else namenLaden();
}
/* Kernteam: beim Zurückkehren ins Fenster frische Daten holen (z. B. neue Stunden oder Anfragen aus dem Ops Team) */
window.addEventListener('focus', function () {
  if (!GELADEN || LAEUFT || !$('dlg').hidden || offenes()) return;
  var ok = function (r) { if (LAEUFT || offenes() || !$('dlg').hidden) return; var el = document.activeElement; if (el && /INPUT|SELECT|TEXTAREA/.test(el.tagName)) return; uebernehmen(r); zeichne(); };
  if (kern()) srv().withSuccessHandler(ok).laden(); else if (TOK) srv().withSuccessHandler(ok).teamLaden(TOK);
});
function fotoZeigen(q) {
  var zeig = function (u) { dlg('<img src="' + h(u) + '" alt="" style="width:100%;border-radius:4px"><div style="margin-top:12px"><button class="btn pri" data-a="zu">Schliessen</button></div>'); };
  if (String(q).indexOf('drive:') !== 0) { zeig(q); return; }
  dlg('<p class="muted">Lädt …</p>');
  var nein = function (e) { dlg('<div class="note">' + h(meldung(e)) + '</div><div style="margin-top:12px"><button class="btn pri" data-a="zu">Schliessen</button></div>'); };
  if (kern()) srv().withSuccessHandler(zeig).withFailureHandler(nein).foto(q); else srv().withSuccessHandler(zeig).withFailureHandler(nein).teamFoto(TOK, q);
}
"""
zeile('function merken() {', '')            # zuerst die alte Fassung entfernen, dann die neue Datenschicht einsetzen
zeile('function naechsteId() {', '')
zeile('function laden() {', DATEN.strip('\n'))
zeile('laden(); aufraeumen(); naechsteId(); zeichne();', 'starten();')
zeile("  else if (a === 'pinOk') {", "  else if (a === 'pinOk') { var pn = DZ.n, pb = b; pb.disabled = true; srv().withSuccessHandler(function (r) { TOK = r.token; try { localStorage.setItem('opsTok', TOK); } catch (e) {} zu(); TAB = 'heute'; starten(); }).withFailureHandler(function (e) { pb.disabled = false; fehler(meldung(e)); }).teamLogin(pn, $('pinF').value.trim()); return; }")
zeile("    if (a === 'foto') {", "    if (a === 'foto') { fotoZeigen(fn.fotos[Number(fv[1])]); return; }")
zeile("  else if (a === 'reset') {", '')
rep("'Bearbeiten': 'Edit',", "'Bearbeiten': 'Edit', 'Lädt …': 'Loading …', 'Jemand hat gleichzeitig etwas geändert. Die Daten wurden neu geladen.': 'Someone else changed something at the same time. The data was reloaded.', 'Zu viele Versuche. Bitte in 15 Minuten nochmals probieren.': 'Too many attempts. Please try again in 15 minutes.',")
# Beispieldaten des Mockups gehören nicht ins echte Tool
i = s.index('function beispiel() {'); j = s.index('\n}\n', i) + 3      # bis zum Ende der Funktion
s = s[:i] + s[j:]
assert 'beispiel(' not in s and 'MOCKUP' not in s and 'example.org' not in s, [x for x in ('beispiel(', 'MOCKUP', 'example.org') if x in s]

def seite(titel, fest):
    t = s.replace("var FEST = 'kern';", "var FEST = '%s';" % fest)
    assert t.count("var FEST = '%s';" % fest) == 1
    return ('<!doctype html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n<base target="_top">\n<title>%s</title>\n'
            '<style>body{margin:0;font-size:14px}img{max-width:100%%}[hidden]{display:none!important}</style>\n</head>\n<body>\n' % titel) + t + '\n</body>\n</html>\n'
open(W + '/apps/ops/Index.html', 'w', encoding='utf-8').write(seite('Ops Tool', 'kern'))
open(W + '/apps/ops-team/Index.html', 'w', encoding='utf-8').write(seite('Ops Team', 'team'))
print('gebaut:', len(s), 'Zeichen pro Seite')
