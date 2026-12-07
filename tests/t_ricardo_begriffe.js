/* Ricardo Tool 07.12.2026 (Jonas): Begriffe wie bei Ricardo. Umbau der Kopfzeile und der Status, Lesen der umbenannten Analyse-Spalten, Einstellungen.
   Erfundene Daten. Lauf: node tests/t_ricardo_begriffe.js (RICARDO_CODE=apps/ricardo-test/Code.gs für die Testversion) */
const h = require('./t_ricardo_p2410_hilfe.js');
const { ok, blatt } = h;
let S = h.sandbox();
/* Kopfzeile aus der Version vor dem Umbau: alte Namen, Kategorie an Stelle 5 */
const L = S.c('L_COLS'), alt = L.slice();
alt.splice(4, 0, 'Kategorie');
const umb = { 'Beschreibung': 'Beschrieb', 'Geprüft': 'Getestet', 'Start': 'Gelistet am', 'Ende': 'Agent Ende' };
const kopfAlt = alt.map(k => umb[k] || k);
const zeile = (id, st) => kopfAlt.map(k => k === 'PG-ID' ? id : k === 'Status' ? st : k === 'Kategorie' ? 'Küche' : k === 'Beschrieb' ? 'Text ' + id : '');
const sh = blatt('Listings', [kopfAlt, zeile('PG-1', 'Gelistet'), zeile('PG-2', 'Unverkauft'), zeile('PG-3', 'Verkauft')]);
S.ctx.__sh = sh;
S.c("kopfUmbenennen_(__sh, UMBENANNT_L)");
ok(sh.d[0].indexOf('Beschreibung') > -1 && sh.d[0].indexOf('Beschrieb') === -1 && sh.d[0].indexOf('Start') > -1 && sh.d[0].indexOf('Ende') > -1 && sh.d[0].indexOf('Geprüft') > -1, 'Kopfzeile umbenannt');
sh.deleteColumn = c => sh.d.forEach(r => r.splice(c - 1, 1));
sh.insertColumnsAfter = () => {}; sh.setFrozenRows = () => {}; sh.setFrozenColumns = () => {};
const rg = sh.getRange; sh.getRange = (...a) => { const r = rg(...a); r.setFontWeight = () => r; r.setBackground = () => r; return r; };
S.c("kopf_(__sh, L_COLS, 2, ALT_L)");
ok(sh.d[0].join('|') === L.join('|'), 'kopf_ nach dem Umbau ohne Fehler, Kategorie weg');
ok(sh.d[1][L.indexOf('Beschreibung')] === 'Text PG-1', 'Beschreibung bleibt in ihrer Spalte');
S.c("statusUmbenennen_(__sh)");
ok(sh.d.slice(1).map(r => r[1]).join() === 'Am Verkaufen,Nicht verkauft,Verkauft', 'Status umbenannt');
const vorher = JSON.stringify(sh.d);
S.c("kopfUmbenennen_(__sh, UMBENANNT_L); statusUmbenennen_(__sh)");
ok(JSON.stringify(sh.d) === vorher, 'zweimal ausführen ändert nichts');
/* Analyse mit den neuen Spaltennamen (ohne Grade) */
S = h.sandbox();
S.ANA.d.splice(0, S.ANA.d.length, ['PG-ID', 'Analyse-Nr', 'Bezeichnung', 'EAN', 'Titel', 'Beschreibung', 'Zustand', 'Startpreis CHF', 'Neupreis CHF', 'Versandklasse', 'Versand CHF', 'Foto-Ordner', 'Fotos', 'Kürzel', 'Analysiert am'],
  ['PG-300', 'A-300', 'Stihl GTA 26', '', 'Stihl Titel', 'Text neu.', 'Neu (gemäss Beschreibung)', 90, 200, 'PostPac B-Post bis 2 kg', 9, '', 3, 'JB', new Date(2026, 9, 20)]);
S.MM.d.splice(0, S.MM.d.length, ['PG-ID', 'Analyse-Nr', 'Bezeichnung', 'EAN', 'Suchauftrag', 'Titel', 'Beschreibung', 'Zustand', 'Preis CHF', 'Neupreis CHF', 'Versandklasse', 'Versand CHF', 'Foto-Ordner', 'Fotos', 'Kürzel', 'Analysiert am', 'Status'],
  ['PG-400', 'A-400', 'Mixer', '', 'Auftrag', 'Mixer', 'MM Text', 'Gebraucht', 80, 400, 'PostPac B-Post bis 2 kg', 9, '', 3, 'JB', new Date(2026, 9, 20), 'Ricardo']);
const a = S.c('leseAnalyse_()');
const p300 = a.filter(x => x.id === 'PG-300')[0], p400 = a.filter(x => x.id === 'PG-400')[0];
ok(p300 && p300.beschrieb === 'Text neu.' && p300.zustand === 'Neu (gemäss Beschreibung)' && p300.grade === 'B', 'Analyse: Beschreibung und Zustand gelesen, Grade aus dem Zustand');
ok(p400 && p400.zustand === 'Gebraucht' && p400.grade === 'C' && p400.vp === 140, 'Matchmaker: Zustand gelesen, Startpreis nach Zustand (35 %)');
ok(S.c("zustandAna_('A')") === 'Neu und originalverpackt' && S.c("zustandAna_('Gebraucht')") === 'Gebraucht', 'Grade-Buchstabe wird übersetzt');
S.ctx.__e = blatt('Einstellungen', [['Einstellung', 'Wert'], ['Startpreis Neu % vom Neupreis', 40], ['Startpreis Gebraucht % vom Neupreis', 30]]);
const pz = S.c("mmProzent_({ getSheetByName: function () { return __e; } })"); ok(pz.ab === 40 && pz.c === 30, 'Startpreis-Prozente mit den neuen Namen aus der Analyse');
/* Status englisch */
ok(S.c("st_('Am Verkaufen')") === 'Selling' && S.c("st_('Nicht verkauft')") === 'Not sold', 'Status englisch');
h.ende();
