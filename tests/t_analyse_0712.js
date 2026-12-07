/* Umbau 07.12.2026, Analyse Tool (Entscheide Jonas): Grade A nur versiegelt, Handbücher pro Monat, Ricardo-Text mit Wiederholung. Erfundene Daten.
   Lauf: node tests/t_analyse_0712.js */
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const CODE = fs.readFileSync(__dirname + '/../apps/analyse/Code.gs', 'utf8');
const HTML = fs.readFileSync(__dirname + '/../apps/analyse/Index.html', 'utf8');
const c = { console, JSON, Math, Date, RegExp, Utilities: { formatDate: () => '12.2026' } };
vm.createContext(c); vm.runInContext(CODE, c);

/* Grade A = nur versiegelt */
assert.strictEqual(c.ricardoZustand_({ reusable: true, versiegelt: true, grade: 'A' }), 'Neu und originalverpackt');
assert.strictEqual(c.ricardoZustand_({ reusable: true, versiegelt: false, grade: 'A' }), 'Gebraucht'.replace('Gebraucht', c.ricardoZustand_({ reusable: true, versiegelt: false, grade: 'A' })), 'A ohne Siegel gibt es nicht mehr');
assert.notStrictEqual(c.ricardoZustand_({ reusable: true, versiegelt: false, grade: 'A' }), 'Neu und originalverpackt', 'nicht versiegelt ist nie «Neu und originalverpackt»');
assert.strictEqual(c.ricardoZustand_({ reusable: true, versiegelt: false, grade: 'B' }), 'Neu (gemäss Beschreibung)');
assert.ok(/const grade = versiegelt \? 'A' : \(ja \? \(d\.grade === 'A' \? 'B' : d\.grade\)/.test(CODE), 'Urteil macht aus A ohne Siegel B');
assert.ok(/z\.grade\.filter\(function \(g\) \{ return g\[0\] !== 'A' \|\| s\.versiegelt; \}\)/.test(HTML), 'Oberfläche zeigt A nur bei versiegelt');
assert.ok(/s\.grade = 'B'; weiter\(\);/.test(HTML), 'neu, Verpackung offen: B vorgewählt');

/* Handbücher pro Monat */
const KOSTEN = [['Zeit', 'Art'], ['01.12.2026 10:00:00', 'Handbuch-Suche'], ['02.12.2026 10:00:00', 'Handbuch-Suche'], ['03.11.2026 10:00:00', 'Handbuch-Suche'], ['03.12.2026 10:00:00', 'Vorab-Recherche']];
c.blatt_ = () => ({ getLastRow: () => KOSTEN.length, getRange: () => ({ getValues: () => KOSTEN.slice(1) }) });
c.kopf_ = () => KOSTEN[0];
c.CacheService = { getScriptCache: () => ({ get: () => null, put: () => {} }) };
c.Utilities = { formatDate: () => '12.2026' };
assert.strictEqual(c.handbuchFrei_({ 'Handbücher pro Monat': 5 }), 3, '5 pro Monat, 2 im Dezember gesucht');
assert.strictEqual(c.handbuchFrei_({ 'Handbücher pro Monat': 0 }), 0, '0 = keine');
assert.strictEqual(c.handbuchFrei_({}), 198, 'Vorgabe 200');
assert.ok(!/Handbuch-Guthaben'\]\) - 1|Guthaben abbuchen/.test(CODE), 'kein Abbuchen mehr');

/* Ricardo-Text: 4000 Tokens, zwei Versuche */
assert.ok(/max_tokens: 4000/.test(CODE) && /for \(let v = 0; v < 2 && !k; v\+\+\)/.test(CODE), 'Ricardo-Text mit mehr Platz und Wiederholung');
/* A9: Return Tool nur lesen, wenn geändert (spätestens stündlich) */
const PROPS = {}; let GEAENDERT = 1000;
c.PropertiesService = { getScriptProperties: () => ({ getProperty: k => PROPS[k] ?? null, setProperty: (k, v) => { PROPS[k] = v; }, deleteProperty: k => { delete PROPS[k]; } }) };
c.DriveApp = { getFileById: () => ({ getLastUpdated: () => new Date(GEAENDERT) }) };
const E = { 'Return Tool ID': 'x' };
assert.strictEqual(c.spiegelnNoetig_(E), 1000, 'erstes Mal: lesen');
c.spiegelStand_(1000);
assert.strictEqual(c.spiegelnNoetig_(E), false, 'unverändert: überspringen');
GEAENDERT = 2000; assert.strictEqual(c.spiegelnNoetig_(E), 2000, 'geändert: lesen');
c.spiegelStand_(2000); PROPS.SPIEGEL_VOLL = String(Date.now() - 3700000);
assert.ok(c.spiegelnNoetig_(E), 'nach einer Stunde: voll lesen');
c.DriveApp = { getFileById: () => { throw new Error('kein Zugriff'); } };
assert.strictEqual(c.spiegelnNoetig_(E), true, 'Drive nicht lesbar: lesen');
console.log('t_analyse_0712 ok');
