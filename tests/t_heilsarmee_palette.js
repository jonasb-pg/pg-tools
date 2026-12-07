/* Heilsarmee Tool 1.8.0: keine Palette eröffnen, die es schon gibt (auch im Lager Scan). Erfundene Daten. Lauf: node tests/t_heilsarmee_palette.js */
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const c = { console: console };
vm.createContext(c);
['Kategorien.gs', 'Code.gs'].forEach((f) => vm.runInContext(fs.readFileSync(__dirname + '/../apps/heilsarmee/' + f, 'utf8'), c));
let n = 0; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; }; const wirft = (f, re, m) => { assert.throws(f, re, m); n++; };
function blatt(name) {
  const rows = [];
  return { rows: rows, getName: () => name, getLastRow: () => rows.length, appendRow: (r) => rows.push(r.slice()), deleteRow: (z) => rows.splice(z - 1, 1), setFrozenRows: () => {},
    getDataRange: () => ({ getDisplayValues: () => rows.map((r) => r.map((x) => (x == null ? '' : String(x)))) }),
    getRange: (r, col, nr, nc) => { nr = nr || 1; nc = nc || 1; const rg = {
      getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const z = rows[r - 1 + i] || []; o.push(Array.from({ length: nc }, (_, j) => (z[col - 1 + j] == null ? '' : z[col - 1 + j]))); } return o; },
      setValues: (v) => { v.forEach((z, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; z.forEach((w, j) => { rows[r - 1 + i][col - 1 + j] = w; }); }); return rg; },
      setFontWeight: () => rg, setBackground: () => rg, setNumberFormat: () => rg }; return rg; } };
}
const B = {}, ss = { getSheetByName: (nm) => B[nm] || null, insertSheet: (nm) => (B[nm] = blatt(nm)), getSheets: () => Object.values(B), deleteSheet: () => {}, setSpreadsheetTimeZone: () => {}, getUrl: () => 'u' };
const LS_ID = '1U_xNdL96lri5tHx1LzMYki1hY0kgTFJeVuDV89O9wW8';
const pal = blatt('Paletten'); pal.rows.push(['Palette-ID', 'Kanal', 'Lagerort', 'Status']);
let lsLesbar = true;
c.SpreadsheetApp = { getActive: () => ss, openById: (id) => { if (id !== LS_ID) return { getSheetByName: () => null }; if (!lsLesbar) throw new Error('kein Zugriff'); return { getSheetByName: (nm) => (nm === 'Paletten' ? pal : null) }; } };
c.LockService = { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) };
c.Session = { getActiveUser: () => ({ getEmail: () => 'test@pretty-good.ch' }) };
c.Utilities = { formatDate: () => '07.12.2026 13:30' };
c.PropertiesService = { getScriptProperties: () => ({ getProperty: () => null }) };
c.CacheService = { getScriptCache: () => ({ get: () => null, put: () => {} }) };
c.setup();
eq(B['Config'].rows.some((r) => r[0] === 'LAGER_SCAN_ID' && r[1] === LS_ID), true, 'Setup ergänzt LAGER_SCAN_ID');

// Lager Scan hat BRO-11 bis BRO-21 (offen, geschlossen, storniert), dazu Fremdes
[['P1', 'Heilsarmee', 'BRO-11', 'offen'], ['P2', 'Heilsarmee', 'BRO-12', 'geschlossen'], ['P3', 'Heilsarmee', '14', 'storniert'], ['P4', 'Caritas', 'Car 77', 'offen'],
 ['P5', 'Heilsarmee', 'bro 20', 'offen'], ['P6', 'Heilsarmee', 'BRO21', 'storniert']].forEach((r) => pal.rows.push(r));
eq(c.neuesLot('Tina').lot, 'BRO-22', 'nächste Nummer nach dem höchsten im Lager Scan (auch «bro 20», «BRO21», storniert zählt)');
eq(c.neuesLot('Tina').lot, 'BRO-23', 'danach weiter hier');
pal.rows.push(['P7', 'Heilsarmee', 'BRO-30', 'offen']);
eq(c.neuesLot('Tina').lot, 'BRO-31', 'neue Palette im Lager Scan wird berücksichtigt');

// Eigener Name: belegte Nummern im Lager Scan abgelehnt
wirft(() => c.lotVonHand('BRO', '12', 'Tina'), /gibt es schon im Lager Scan/, 'BRO-12 gibt es im Lager Scan');
wirft(() => c.lotVonHand('bro', '20', 'Tina'), /gibt es schon im Lager Scan/, 'bro-20 = «bro 20»');
wirft(() => c.lotVonHand('Car', '77', 'Tina'), /gibt es schon im Lager Scan/, 'Car-77 = «Car 77»');
eq(c.lotVonHand('BRO', '40', 'Tina').lot, 'BRO-40', 'freie Nummer geht');
eq(c.neuesLot('Tina').lot, 'BRO-41', 'automatisch nach eigenem BRO-40');
wirft(() => c.lotVonHand('BRO', '40', 'Tina'), /gibt es schon\./, 'hier doppelt bleibt abgelehnt');

// Lager Scan nicht lesbar: nichts eröffnen
const vor = B['Lots'].rows.length;
lsLesbar = false;
wirft(() => c.neuesLot('Tina'), /Lager Scan nicht lesbar/, 'ohne Lager Scan kein neues Lot');
wirft(() => c.lotVonHand('Palette', '1', 'Tina'), /Lager Scan nicht lesbar/, 'ohne Lager Scan kein eigenes Lot');
eq(B['Lots'].rows.length, vor, 'keine Zeile angelegt');
lsLesbar = true;

// Spalte fehlt
pal.rows[0][2] = 'Ort';
wirft(() => c.neuesLot('Tina'), /Spalte «Lagerort»/, 'ohne Spalte Lagerort kein Lot'); pal.rows[0][2] = 'Lagerort';

// Prüfung abschaltbar: Config «aus»
B['Config'].rows.forEach((r) => { if (r[0] === 'LAGER_SCAN_ID') r[1] = 'aus'; });
lsLesbar = false;
eq(c.neuesLot('Tina').lot, 'BRO-42', 'LAGER_SCAN_ID aus: keine Prüfung, zählt nur hier');
console.log('Alle ' + n + ' Tests bestanden');
