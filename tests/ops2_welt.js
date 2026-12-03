/* Schein-Umgebung für das Ops Tool 2: Sheet, Eigenschaften, Cache, Mail, Drive. Von t_ops2.js und t_ops2_ui.js genutzt. */
const fs = require('fs'), vm = require('vm'), assert = require('assert');
function blatt(name) {
  const rows = [];
  const s = { name, rows, getLastRow: () => { let l = rows.length; while (l > 0 && !(rows[l - 1] || []).some((w) => w !== '' && w != null)) l--; return l; },
    appendRow: (r) => { rows.push(r.slice()); }, setFrozenRows: () => {},
    getRange: (r, c, nr, nc) => {
      nr = nr || 1; nc = nc || 1;
      const rg = {
        getDisplayValues: () => { const o = []; for (let i = 0; i < nr; i++) { const z = rows[r - 1 + i] || []; o.push(Array.from({ length: nc }, (_, j) => (z[c - 1 + j] == null ? '' : String(z[c - 1 + j])))); } return o; },
        setValues: (v) => { v.forEach((z, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; z.forEach((w, j) => { rows[r - 1 + i][c - 1 + j] = w; }); }); return rg; },
        clearContent: () => { for (let i = 0; i < nr; i++) { const z = rows[r - 1 + i]; if (z) for (let j = 0; j < nc; j++) z[c - 1 + j] = ''; } return rg; },
        setNumberFormat: () => rg, setFontWeight: () => rg };
      return rg;
    } };
  return s;
}
function welt(oeff, geteilt, heute) {
  const g = geteilt || { tabs: {}, props: { DB_ID: 'db1' }, cache: {}, mails: [], dateien: {} };
  const ss = { getSheetByName: (x) => g.tabs[x] || null, insertSheet: (x) => (g.tabs[x] = blatt(x)), getId: () => 'db1', getUrl: () => 'https://example.org/db1' };
  const c = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, Error, mail: 'jonas.b@pretty-good.ch',
    SpreadsheetApp: { openById: (id) => { assert.strictEqual(id, 'db1'); return ss; }, create: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in g.props ? g.props[k] : null), setProperty: (k, v) => { g.props[k] = String(v); } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => (k in g.cache ? g.cache[k] : null), put: (k, v) => { g.cache[k] = v; }, remove: (k) => { delete g.cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => c.mail }) },
    MailApp: { sendEmail: (an, betreff, text) => g.mails.push({ an, betreff, text }) },
    Utilities: { formatDate: (d, tz, f) => (f === 'yyyy-MM-dd' ? (heute || '2026-12-03') : (heute || '2026-12-03') + ' 10:00:00'), getUuid: () => 'u' + Math.random().toString(16).slice(2) + '-x',
      base64Decode: (s) => Buffer.from(s, 'base64'), base64Encode: (b) => Buffer.from(b).toString('base64'), newBlob: (bytes, typ, name) => ({ bytes, typ, name }) },
    DriveApp: { createFolder: () => ({ getId: () => 'ordner1' }), getFolderById: () => ({ createFile: (b) => { const id = 'f' + (Object.keys(g.dateien).length + 1); g.dateien[id] = b; return { getId: () => id }; } }),
      getFileById: (id) => ({ getBlob: () => ({ getContentType: () => g.dateien[id].typ, getBytes: () => g.dateien[id].bytes }) }) },
    HtmlService: {} };
  vm.createContext(c);
  vm.runInContext(fs.readFileSync(__dirname + '/../apps/ops/Code.gs', 'utf8'), c);
  /* Wie in Apps Script: Modus.gs wird als eigene Datei NACH Code.gs geladen */
  if (oeff) vm.runInContext(fs.readFileSync(__dirname + '/../apps/ops-team/Modus.gs', 'utf8'), c);
  return { c, g };
}

module.exports = { welt };
