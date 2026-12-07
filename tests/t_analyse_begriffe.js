/* 07.12.2026: Begriffe wie bei Ricardo (Umbau Kopfzeilen und Grade → Zustand). Erfundene Daten. Lauf: node tests/t_analyse_begriffe.js */
const vm = require('vm'), fs = require('fs'), assert = require('assert');
const c = { console, Utilities: { formatDate: () => '' }, CacheService: { getScriptCache: () => ({ removeAll() {} }) } };
vm.createContext(c); vm.runInContext(fs.readFileSync(__dirname + '/../apps/analyse/Code.gs', 'utf8'), c);
function blatt(name, rows) {
  return { name, rows, getName() { return name; }, getLastColumn() { return rows[0] ? rows[0].length : 0; }, getLastRow() { return rows.length; },
    getRange(r, col, nr, nc) { const self = this; nr = nr || 1; nc = nc || 1;
      return { getValues() { return self.rows.slice(r - 1, r - 1 + nr).map(z => z.slice(col - 1, col - 1 + nc)); },
        setValues(v) { v.forEach((z, i) => z.forEach((x, j) => { self.rows[r - 1 + i][col - 1 + j] = x; })); },
        setValue(x) { self.rows[r - 1][col - 1] = x; } }; },
    deleteColumn(col) { this.rows.forEach(z => z.splice(col - 1, 1)); } };
}
const A = blatt('Analysen', [['Analyse-Nr', 'Reusable', 'Grade', 'Befund'], ['A-1', 'Ja', 'A', 'Kratzer'], ['A-2', 'Ja', 'C', ''], ['A-3', 'Nein', '', 'Defekt']]);
const R = blatt('Ricardo', [['PG-ID', 'Titel', 'Artikelbeschrieb', 'Ricardo-Zustand', 'Grade', 'Versandklasse', 'Status'], ['PG-1', 'T', 'Text', 'Gebraucht', 'C', '0-30 kg / Sperrgut B-Post', 'Offen']]);
const M = blatt('Matchmaker', [['PG-ID', 'Titel', 'Artikelbeschrieb', 'Zustand', 'Grade', 'Preis CHF'], ['PG-2', 'T', 'Text', 'Neu (gemäss Beschreibung)', 'B', 20]]);
const ss = { getSheetByName: n => ({ Analysen: A, Ricardo: R, Matchmaker: M })[n] };
c.begriffeUmbau_(ss);
assert.deepStrictEqual(A.rows[0], ['Analyse-Nr', 'Reusable', 'Zustand', 'Mängel']);
assert.deepStrictEqual(A.rows.map(z => z[2]), ['Zustand', 'Neu und originalverpackt', 'Gebraucht', '']);
assert.strictEqual(A.rows[1][3], 'Kratzer', 'Mängel bleiben in ihrer Spalte');
assert.deepStrictEqual(R.rows, [['PG-ID', 'Titel', 'Beschreibung', 'Zustand', 'Versandklasse', 'Status'], ['PG-1', 'T', 'Text', 'Gebraucht', 'Sperrgut B-Post bis 30 kg', 'Offen']]);
assert.deepStrictEqual(M.rows, [['PG-ID', 'Titel', 'Beschreibung', 'Zustand', 'Preis CHF'], ['PG-2', 'T', 'Text', 'Neu (gemäss Beschreibung)', 20]]);
const vorher = JSON.stringify([A.rows, R.rows, M.rows]);
c.begriffeUmbau_(ss);
assert.strictEqual(JSON.stringify([A.rows, R.rows, M.rows]), vorher, 'zweimal ausführen ändert nichts');
/* Lesen: alter und neuer Name */
assert.strictEqual(c.gradeAus_('Gebraucht'), 'C'); assert.strictEqual(c.gradeAus_('B'), 'B'); assert.strictEqual(c.gradeAus_(''), '');
assert.strictEqual(c.feld_({ 'Befund': 'alt' }, 'Mängel', 'Befund'), 'alt'); assert.strictEqual(c.feld_({ 'Mängel': 'neu', 'Befund': 'alt' }, 'Mängel', 'Befund'), 'neu');
assert.strictEqual(c.zustandText_('A'), 'Neu und originalverpackt');
console.log('t_analyse_begriffe ok');
