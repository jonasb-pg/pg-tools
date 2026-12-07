/* Heilsarmee Tool 1.5.0: Reuse-Export einlesen, Abbild der Retouren, Daten für die Suche im Gerät. Erfundene Daten. Lauf: node tests/t_heilsarmee_daten.js */
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const c = { console: console };
vm.createContext(c);
['Kategorien.gs', 'Code.gs'].forEach((f) => vm.runInContext(fs.readFileSync(__dirname + '/../apps/heilsarmee/' + f, 'utf8'), c));
let n = 0; const ok = (b, m) => { assert.ok(b, m); n++; }; const J = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x))); const eq = (a, b, m) => { assert.deepStrictEqual(J(a), J(b), m); n++; };

function blatt(name) {
  const rows = [];
  const s = { name: name, rows: rows, getLastRow: () => { let l = rows.length; while (l > 0 && !(rows[l - 1] || []).some((x) => x !== '' && x != null)) l--; return l; }, getSheetId: () => 7,
    appendRow: (r) => { rows.push(r.slice()); }, deleteRow: (z) => { rows.splice(z - 1, 1); }, clear: () => { rows.length = 0; }, setFrozenRows: () => {},
    getDataRange: () => ({ getDisplayValues: () => rows.map((r) => r.map((x) => (x == null ? '' : String(x)))) }),
    getRange: (r, col, nr, nc) => {
      nr = nr || 1; nc = nc || 1;
      const rg = {
        getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const z = rows[r - 1 + i] || []; o.push(Array.from({ length: nc }, (_, j) => (z[col - 1 + j] == null ? '' : z[col - 1 + j]))); } return o; },
        setValues: (v) => { assert.strictEqual(v.length, nr, 'Zeilenzahl passt zum Bereich'); v.forEach((z, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; z.forEach((w, j) => { rows[r - 1 + i][col - 1 + j] = w; }); }); return rg; },
        setValue: (v) => rg.setValues([[v]]), clearContent: () => { for (let i = 0; i < nr; i++) if (rows[r - 1 + i]) for (let j = 0; j < nc; j++) rows[r - 1 + i][col - 1 + j] = ''; return rg; },
        setFormula: (f) => rg.setValues([[f]]), setFormulas: (f) => rg.setValues(f),
        setFontWeight: () => rg, setBackground: () => rg, setNumberFormat: () => rg, setBorder: () => rg, setFontFamily: () => rg, setFontSize: () => rg,
      };
      return rg;
    } };
  return s;
}
const blaetter = {};
const ss = { getSheetByName: (nm) => blaetter[nm] || null, insertSheet: (nm) => (blaetter[nm] = blatt(nm)), getSheets: () => Object.values(blaetter), deleteSheet: () => {}, setSpreadsheetTimeZone: () => {}, getUrl: () => 'https://sheet' };
c.SpreadsheetApp = { getActive: () => ss, BorderStyle: { SOLID: 1 } };
c.LockService = { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) };
let MAIL = 'Jonas.B@pretty-good.ch'; c.Session = { getActiveUser: () => ({ getEmail: () => MAIL }) };
c.Utilities = { formatDate: () => '03.12.2026 18:00' };
const props = {}; c.PropertiesService = { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; } }) };
const cache = {}; c.CacheService = { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; } }) };
const KOPF = ['', 'ID', 'Sendung', 'Erfasst', 'Bezeichnung', '#', 'Barcode', 'Link', 'Kategorie', 'OVP', 'VP', 'Wert', 'CH', 'Lagerort'];
const rtH = blatt('Heilsarmee'), rtO = blatt('Online');
rtH.rows.push(['HEILSARMEE'], [], KOPF, ['', 'PG-100', 'S1', '', 'Testmarke Speiseteller Gamma', '1', '7612345678901', '', 'Home', '39,00', '', '', '', 'HEI-1']);
rtO.rows.push(KOPF, ['', 'PG-200', 'S2', '', '=Beispiel Lampe', '2', '0012345678905', '', 'Home', '118,00', '', '', '', 'ONL-3'], ['', 'PG-100', 'S2', '', 'Doppelt', '1', '', '', '', '', '', '', '', '']);
let rtLesbar = true, rtGelesen = 0, rtSchreibt = 0;
[rtH, rtO].forEach((b) => { ['appendRow', 'deleteRow', 'clear'].forEach((f) => { b[f] = () => { rtSchreibt++; }; }); });
const LSP = { getDataRange: () => ({ getDisplayValues: () => [['Palette-ID', 'Kanal', 'Lagerort', 'Status']] }) };   // 1.8.0: Lager Scan, leer
c.SpreadsheetApp.openById = (id) => { if (id === '1U_xNdL96lri5tHx1LzMYki1hY0kgTFJeVuDV89O9wW8') return { getSheetByName: (nm) => (nm === 'Paletten' ? LSP : null) }; rtGelesen++; if (!rtLesbar) throw new Error('kein Zugriff'); return { getSheetByName: (nm) => ({ Heilsarmee: rtH, Online: rtO }[nm] || null) }; };

// CSV
eq(c.csv_('﻿a,b\n"x, y","Zeile 1\nZeile 2"\n"sagt ""hallo""",2\n\n'), [['a', 'b'], ['x, y', 'Zeile 1\nZeile 2'], ['sagt "hallo"', '2']], 'CSV: BOM, Komma im Feld, Umbruch im Feld, doppelte Anführungszeichen, Leerzeile');
eq(c.csv_('a;b\r\n1;2'), [['a', 'b'], ['1', '2']], 'CSV mit Strichpunkt und CRLF');
eq(['Wädi', 'EHF Muri', 'EHF Bern', 'RECYCLINGPARK BASEL', 'Werkhof Riehen', 'Unbekannter Hof'].map(c.sammelOrt_), ['Wädenswil', 'Muri', 'Bern', 'Basel', 'Riehen', ''], 'Ort aus dem Namen der Quelle');

c.setup();
c.neuesLot('Tina');
// Start ohne Daten: Abbild der Retouren wird einmal angelegt
let d = c.daten();
eq(d.retouren, [['PG-100', 'Testmarke Speiseteller Gamma', 1, '7612345678901', 39, 'HEI-1'], ['PG-200', '=Beispiel Lampe', 2, '0012345678905', 118, 'ONL-3']], 'Abbild: Heilsarmee zuerst, PG-ID einmal, EAN mit führender 0');
eq(blaetter['Retouren'].rows[2][1], ' =Beispiel Lampe', 'Text mit = wird im Sheet nicht zur Formel');
eq(d.reuse, [], 'noch kein Reuse'); ok(d.stand.retouren.n === 2 && d.stand.reuse === null, 'Stand Retouren gesetzt, Reuse nie');
const g1 = rtGelesen; c.daten(); eq(rtGelesen, g1, 'zweiter Abruf liest das Return Tool nicht mehr');

// Reuse-Export (mein Format)
const EXP = '﻿PG-ID,Nr,Status,Beschreibung,Marke,Kategorie,Neuwert CHF,Wert angenommen CHF,Menge,Gewicht kg,Lagerort,Kanal,Erfasst am,Quelle,Ort Sammelstelle\n' +
  'RU1740,1740,Aufbereitung,"Stuhl, Holz",Testmarke,Möbel,120,40,1,5,H-2,Heilsarmee,01.10.2026,EHF Muri,Muri\n' +
  'PG–RU–13503,13503,Analyse,Pfanne 28 cm,,Haushalt,"49,90",,4,,,Heilsarmee,02.10.2026,Wädi,Wädenswil\n' +
  'RU1741,1741,Verkauft,Weg,,,10,,1,,,,,,\n' + 'RU1742,1742,[TEST],Test,,,10,,1,,,,,,\n' + 'RU1740,1740,Aufbereitung,Doppelt,,,1,,1,,,,,,\n';
d = c.reuseEinlesen(EXP, 'Tina');
eq(d.reuse, [['RU1740', '1740', 'Stuhl, Holz', 'Testmarke', 'Möbel', 120, 40, 1, 'H-2', 'EHF Muri', 'Muri'], ['PG–RU–13503', '13503', 'Pfanne 28 cm', '', 'Haushalt', 49.9, null, 4, '', 'Wädi', 'Wädenswil']], 'Reuse eingelesen: ohne Verkauft, Test und Doppelte');
ok(d.stand.reuse.n === 2 && d.stand.reuse.von === 'Tina', 'Stand Reuse');
eq(blaetter['Reuse'].rows[0], vm.runInContext('REUSE_COLS', c), 'Kopfzeile Tab Reuse');
// Format Stefan (Core Objects), ohne Ort: aus der Quelle
const ST = 'Core - Desc Full;Core - Desc Brand;Core - Category;Core - Source;Core - Storage Location;Core PG ID - Nr;Core PG ID - Readable;Core - 1 - Status;Core - Amount;Value - New;Value - Assumed;m31?-Sales Channel\n' +
  'Lampe;Marke B;Licht;EHF Thun;H-9;2001;RU2001;Aufbereitung;2;80;20;Heilsarmee\nVase;;Deko;Wädi;;2002;RU2002;Analyse;1;;;Ikea\nTeller;;Haushalt;EHF Bern;;2003;RU2003;Analyse;1;12;;Shop\n';
d = c.reuseEinlesen(ST, 'Tina');
eq(d.reuse[0], ['RU2001', '2001', 'Lampe', 'Marke B', 'Licht', 80, 20, 2, 'H-9', 'EHF Thun', 'Thun'], 'Format Core Objects, Ort aus der Quelle');
eq(blaetter['Reuse'].rows[1][9], 'Heilsarmee', 'Kanal aus «m31?-Sales Channel»');
eq(d.reuse.length, 3, 'alter Inhalt ersetzt');
// Schutz: viel kleinere Datei braucht Bestätigung, falsche Datei wird abgelehnt, alter Stand bleibt
const klein = 'PG-ID,Beschreibung\nRU9,Eins\n';
assert.throws(() => c.reuseEinlesen(klein, 'Tina'), /\[bestaetigen\]$/, 'kleine Datei: Bestätigung'); n++;
eq(c.daten().reuse.length, 3, 'ohne Bestätigung nichts ersetzt');
assert.throws(() => c.reuseEinlesen('Name,Preis\nA,1\n'), /kein Reuse-Export/, 'falsche Datei'); n++;
assert.throws(() => c.reuseEinlesen(''), /leer/, 'leere Datei'); n++;
assert.throws(() => c.reuseEinlesen('PG-ID,Beschreibung,Status\nRU1,x,Verkauft\n'), /kein Reuse-Stück/, 'nur Verkaufte'); n++;
eq(c.daten().reuse.length, 3, 'nach Fehlern unverändert');
d = c.reuseEinlesen(klein, 'Tina', true);
eq(d.reuse, [['RU9', '', 'Eins', '', '', null, null, 1, '', '', '']], 'mit Bestätigung ersetzt, Rest geleert');
eq(blaetter['Reuse'].getLastRow(), 2, 'Tab Reuse: Kopf + 1');

// Retouren aktualisieren
rtH.rows.push(['', 'PG-300', 'S3', '', 'Neu erfasst', '1', '', '', '', '', '', '', '', '']);
d = c.retourenAktualisieren('Tina');
eq(d.retouren.map((x) => x[0]), ['PG-100', 'PG-300', 'PG-200'], 'neues Stück im Abbild');
eq(d.retouren[1][4], null, 'ohne OVP: null');
rtLesbar = false;
assert.throws(() => c.retourenAktualisieren('Tina'), /kein Zugriff/, 'Return Tool nicht lesbar'); n++;
eq(c.daten().retouren.length, 3, 'Abbild bleibt, wenn das Return Tool nicht lesbar ist');
rtLesbar = true;
eq(rtSchreibt, 0, 'ins Return Tool wurde nie geschrieben');

// Reuse-Stück speichern: Quelle Reuse, Gebraucht 75% Rabatt, Sammelstelle in der Bemerkung; vergeben in den Daten
c.reuseEinlesen(EXP, 'Tina');
const s = c.stueckSpeichern({ lot: 'BRO-1', pgid: 'PG–RU–13503', ean: '', bez: 'Pfanne 28 cm', menge: 4, zustand: 'Gebraucht', ovp: 49.9, quelle: 'Reuse', ort: '', von: 'Tina', bemerkung: 'Sammelstelle: Wädi, Wädenswil' });
eq([s.pos, s.preis], ['BRO-1/1', 14.9], 'Reuse 49.90 Gebraucht → 12.48 → 14.90');
const z = blaetter['Stücke'].rows[1], S = vm.runInContext('ST_COLS', c);
eq([z[S.indexOf('Quelle')], z[S.indexOf('PG-ID')], z[S.indexOf('Menge')], z[S.indexOf('OVP CHF')], z[S.indexOf('Bemerkung')], z[S.indexOf('Preis von Hand')]], ['Reuse', 'PG–RU–13503', 4, 49.9, 'Sammelstelle: Wädi, Wädenswil', ''], 'Zeile im Tab Stücke');
eq(c.daten().vergeben, { 'PG-RU-13503': 'BRO-1/1 (BRO-1)' }, 'vergeben mit normalisierter ID');
assert.throws(() => c.stueckSpeichern({ lot: 'BRO-1', pgid: 'PG-RU-13503', bez: 'x', zustand: 'Gebraucht', ovp: 49.9 }), /\[doppelt\]/, 'Reuse doppelt, auch mit anderen Strichen'); n++;
eq(blaetter['Stücke'].rows.length, 2, 'Einlesen und Aktualisieren haben «Stücke» nicht berührt'); eq(blaetter['Lots'].rows.length, 2, '«Lots» unverändert');

// 1.6.1: Standard «Alle» – jede Person ist Admin, auch ohne erkannte Mail
MAIL = ''; ok(c.getBootstrap().admin === true, 'Standard Alle: ohne Mail Admin'); MAIL = 'tina@pretty-good.ch'; ok(c.getBootstrap().admin === true && c.sucheSetzen('Alles').suche === 'Alles', 'Standard Alle: alle dürfen');
const adm = blaetter['Config'].rows.filter((r) => r[0] === 'ADMINS')[0]; eq(adm[1], 'Alle', 'Config ADMINS = Alle');
adm[1] = ''; ok(c.getBootstrap().admin === true, 'leere Zeile: wie Alle');
adm[1] = 'jonas.b@pretty-good.ch'; MAIL = 'Jonas.B@pretty-good.ch';
// 1.6.0 Admin eingeschränkt: Rechte und Sucheinstellung
let bt = c.getBootstrap();
eq([bt.admin, bt.suche, bt.sheetUrl], [true, 'Alles', 'https://sheet'], 'Admin erkannt (Gross-/Kleinschreibung egal), Suche Standard Alles');
eq(c.sucheSetzen('Nur Reuse'), { suche: 'Nur Reuse' }, 'Suche gesetzt');
eq([c.getBootstrap().suche, c.daten().suche], ['Nur Reuse', 'Nur Reuse'], 'Einstellung kommt bei allen an');
eq(blaetter['Config'].rows.filter((r) => r[0] === 'SUCHE').map((r) => r[1]), ['Nur Reuse'], 'im Tab Config, eine Zeile');
c.sucheSetzen('Nur Retouren'); eq(blaetter['Config'].rows.filter((r) => r[0] === 'SUCHE').map((r) => r[1]), ['Nur Retouren'], 'überschrieben, nicht verdoppelt');
assert.throws(() => c.sucheSetzen('Quatsch'), /Unbekannte Einstellung/, 'unbekannter Wert'); n++;
blaetter['Config'].rows.filter((r) => r[0] === 'SUCHE')[0][1] = 'kaputt'; eq(c.getBootstrap().suche, 'Alles', 'kaputter Wert im Sheet: Alles');
MAIL = 'tina@pretty-good.ch';
eq(c.getBootstrap().admin, false, 'andere Person: kein Admin');
['neuesLot', 'lotAbschliessen', 'sucheSetzen', 'reuseEinlesen', 'retourenAktualisieren'].forEach((f) => { assert.throws(() => c[f]('BRO-1', 'Tina'), /Nur für Admins/, f + ' nur für Admins'); n++; });
const g2 = rtGelesen; ok(c.retourenAktualisieren('Tina', true).retouren.length === 3 && rtGelesen === g2, 'automatisch: frisches Abbild wird nicht neu gelesen, kein Adminrecht nötig');
props['HA_STAND_RETOUREN'] = JSON.stringify({ am: Date.now() - 13 * 3600 * 1000, n: 3 });
c.retourenAktualisieren('Tina', true); ok(rtGelesen === g2 + 1 && JSON.parse(props['HA_STAND_RETOUREN']).von === 'automatisch', 'automatisch: altes Abbild wird aufgefrischt');
ok(c.stueckSpeichern({ lot: 'BRO-1', bez: 'Tasse', zustand: 'Gebraucht', ovp: 20, von: 'Tina' }).pos === 'BRO-1/2' && c.suche('7612345678901').treffer.length === 1, 'Bepreisen und Suchen bleiben für alle offen');
eq(c.stueckLoeschen('BRO-1/2').stuecke.length, 1, 'Löschen bleibt für alle offen');
MAIL = ''; eq(c.getBootstrap().admin, false, 'ohne Mail: kein Admin');
blaetter['Config'].rows.filter((r) => r[0] === 'ADMINS')[0][1] = 'jonas.b@pretty-good.ch; Tina@pretty-good.ch'; MAIL = 'tina@pretty-good.ch';
eq(c.neuesLot('Tina').lot, 'BRO-2', 'zweite Adresse in ADMINS: Admin');
console.log('Alle ' + n + ' Tests bestanden');
