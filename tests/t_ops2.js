/* Ops Tool 2.0.0: Datenbank-Schicht, Kernteam speichern mit Versionsprüfung, Ops Team (PIN, Sicht, nur Eigenes schreiben). Schein-Sheet. Erfundene Daten.
   Lauf: TZ=Europe/Zurich node tests/t_ops2.js */
process.env.TZ = 'Europe/Zurich';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
let n = 0; const ok = (b, m) => { assert.ok(b, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m); n++; };
const wirft = (f, re, m) => { let e = null; try { f(); } catch (x) { e = x; } assert.ok(e && re.test(e.message), m + ' → ' + (e && e.message)); n++; };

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
function welt(oeff, geteilt) {
  const g = geteilt || { tabs: {}, props: { DB_ID: 'db1' }, cache: {}, mails: [], dateien: {} };
  const ss = { getSheetByName: (x) => g.tabs[x] || null, insertSheet: (x) => (g.tabs[x] = blatt(x)), getId: () => 'db1', getUrl: () => 'https://example.org/db1' };
  const c = { console, JSON, Date, Math, Number, String, Object, Array, RegExp, Error, mail: 'jonas.b@pretty-good.ch',
    SpreadsheetApp: { openById: (id) => { assert.strictEqual(id, 'db1'); return ss; }, create: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in g.props ? g.props[k] : null), setProperty: (k, v) => { g.props[k] = String(v); } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => (k in g.cache ? g.cache[k] : null), put: (k, v) => { g.cache[k] = v; }, remove: (k) => { delete g.cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => c.mail }) },
    MailApp: { sendEmail: (an, betreff, text) => g.mails.push({ an, betreff, text }) },
    Utilities: { formatDate: (d, tz, f) => (f === 'yyyy-MM-dd' ? '2026-12-03' : '2026-12-03 10:00:00'), getUuid: () => 'u' + Math.random().toString(16).slice(2) + '-x',
      base64Decode: (s) => Buffer.from(s, 'base64'), base64Encode: (b) => Buffer.from(b).toString('base64'), newBlob: (bytes, typ, name) => ({ bytes, typ, name }) },
    DriveApp: { createFolder: () => ({ getId: () => 'ordner1' }), getFolderById: () => ({ createFile: (b) => { const id = 'f' + (Object.keys(g.dateien).length + 1); g.dateien[id] = b; return { getId: () => id }; } }),
      getFileById: (id) => ({ getBlob: () => ({ getContentType: () => g.dateien[id].typ, getBytes: () => g.dateien[id].bytes }) }) },
    HtmlService: {} };
  vm.createContext(c);
  vm.runInContext((oeff ? 'const OEFFENTLICH = true;\n' : '') + fs.readFileSync(__dirname + '/../apps/ops/Code.gs', 'utf8'), c);
  return { c, g };
}

/* ---------- Kernteam ---------- */
const K = welt(false), k = K.c, g = K.g;
ok(/Datenbank bereit/.test(k.einrichten()), 'einrichten läuft');
eq(k.laden().S.orte.map((o) => o.id), ['hq', 'al', 'lo'], 'Standorte angelegt');
eq(k.laden().S.schichten.length, 11, '10 Schichten plus Divers');
eq(k.laden().S.voll, 41, '100% = 41 Stunden');
ok(/Datenbank bereit/.test(k.einrichten()) && k.laden().S.schichten.length === 11, 'einrichten zweimal: nichts doppelt');

const P = [{ name: 'Anna', aktiv: true, typ: 'fix', pin: '4711', satz: 0, fixlohn: 5000, pensum: 100, ferien: 5, ab: '2026-12-01', vertrag: 'https://example.org/v-anna', lohn: 'https://example.org/l-anna' },
  { name: 'Ben', aktiv: true, typ: 'pool', pin: '4712', satz: 28.8, fixlohn: 0, pensum: 0, ferien: 0, ab: '', vertrag: '', lohn: '' },
  { name: 'Cem', aktiv: false, typ: 'pool', pin: '4713', satz: 28.8, fixlohn: 0, pensum: 0, ferien: 0, ab: '', vertrag: '', lohn: '' }];
let r = k.speichern({ personen: P, std: { ga: [['Anna'], ['Anna', 'Ben'], [], [], ['Ben']], vx: [[], [], [], [], []] }, plan: { '2026-12-03|al': [{ n: 'Ben', halb: false, s: 'ga', s2: 're' }], '2026-12-04|hq': [] },
  zuteil: { '5|2026-12-03': 'Ben' }, bezahlt: { '2026-11': true }, voll: 42, mail: 'ops@example.org' }, {});
ok(r.ok && r.v.personen === 1 && r.v.plan === 1, 'speichern: ok, Versionen hochgezählt');
let S = k.laden().S;
eq(S.personen, P, 'Personen kommen gleich zurück (Zahlen, Ja/Nein, Text)');
eq(S.std, { ga: [['Anna'], ['Anna', 'Ben'], [], [], ['Ben']], vx: [[], [], [], [], []] }, 'Standardwoche inkl. leerer Schicht');
eq(S.plan, { '2026-12-03|al': [{ n: 'Ben', halb: false, s: 'ga', s2: 're' }], '2026-12-04|hq': [] }, 'Plan inkl. geleertem Tag');
eq([S.zuteil, S.bezahlt, S.voll, S.mail], [{ '5|2026-12-03': 'Ben' }, { '2026-11': true }, 42, 'ops@example.org'], 'Zuteilung, bezahlt, Einstellungen');
eq(g.tabs['PERSONEN'].rows[1].slice(0, 5), ['Anna', 'ja', 'fix', '4711', '0'], 'im Sheet steht alles als Text');

r = k.speichern({ personen: P.slice(0, 2) }, {});
ok(r.konflikt && r.S.personen.length === 3, 'veraltete Version: abgelehnt, frische Daten zurück, nichts geschrieben');
wirft(() => k.speichern({ geheim: 1 }, {}), /Unbekannte Sammlung/, 'unbekannte Sammlung');
k.mail = 'fremd@example.org'; wirft(() => k.laden(), /nur für Pretty-Good-Konten/, 'fremde Domain kommt nicht ins Kernteam-Tool'); k.mail = 'jonas.b@pretty-good.ch';

const ST = [{ id: 1, p: 'Anna', d: '2026-12-02', von: '08:00', bis: '16:30', pause: 30, s: 'ga' }, { id: 2, p: 'Ben', d: '2026-12-02', von: '07:30', bis: '16:00', pause: 45, s: 'vx' }, { id: 3, p: 'Ben', d: '2026-11-20', von: '08:00', bis: '12:00', pause: 0, s: 'vx' }];
r = k.speichern({ stunden: ST, todos: [{ id: 5, text: 'Paletten richten', ort: 'al', person: 'Ben', art: 'einmal', wt: 0, d: '2026-12-03', bis: '', sp: false, own: false, aus: false }, { id: 6, text: 'Handschuhe', ort: '', person: 'Anna', art: 'einmal', wt: 0, d: '', bis: '', sp: false, own: true, aus: false }],
  abw: [{ id: 7, p: 'Anna', von: '2026-12-09', bis: '2026-12-09', grund: 'Krank', halb: false }], infos: [{ titel: 'WLAN', inhalt: 'Beispiel', verdeckt: false }],
  news: [{ id: 8, text: 'Neu', link: '', fotos: ['data:image/jpeg;base64,' + Buffer.from('bild').toString('base64'), 'kaputt'] }], erledigt: { 'n|8|Anna': '2026-12-03' } }, k.laden().v);
ok(r.ok, 'zweites Speichern mit aktueller Version');
eq(r.news[0].fotos, ['drive:f1'], 'Foto liegt im Drive, in der Datenbank steht nur der Verweis; Unbrauchbares fällt weg');
eq(k.foto('drive:f1'), 'data:image/jpeg;base64,' + Buffer.from('bild').toString('base64'), 'Foto wieder lesen');
wirft(() => k.foto('drive:fremd'), /nicht gefunden/, 'nur Fotos aus den Infos sind lesbar');
eq(g.tabs['STUNDEN 2026-12'].rows.slice(1).map((z) => z.join('|')), ['Anna|2026-12-02|Galaxus|08:00|16:30|30|8.00', 'Ben|2026-12-02|vidaXL|07:30|16:00|45|7.75', 'TOTAL||||||15.75'], 'Monats-Tab Dezember mit Total');
ok(!!g.tabs['STUNDEN 2026-11'], 'Monats-Tab November');
ok(g.tabs['LOG'].rows.length >= 3, 'Log wird geschrieben');

/* ---------- Ops Team (öffentliches Projekt, gleiche Datenbank) ---------- */
const TW = welt(true, g), t = TW.c;
wirft(() => t.laden(), /Kein Zugriff/, 'öffentliches Projekt: kein Kernteam-Zugriff');
wirft(() => t.speichern({ personen: [] }, {}), /Kein Zugriff/, 'öffentliches Projekt: kein Kernteam-Schreiben');
wirft(() => t.einrichten(), /Ops Tool/, 'einrichten nur im Kernteam-Projekt');
eq(t.teamStart().namen, ['Anna', 'Ben'], 'Namensliste: nur Aktive');
wirft(() => t.teamLogin('Ben', '0000'), /stimmt nicht/, 'falscher PIN');
wirft(() => t.teamLogin('Cem', '4713'), /stimmt nicht/, 'inaktive Person kommt nicht rein');
for (let i = 0; i < 4; i++) wirft(() => t.teamLogin('Ben', '1'), /stimmt nicht/, 'Fehlversuch');
wirft(() => t.teamLogin('Ben', '4712'), /Zu viele Versuche/, 'nach 5 Fehlversuchen gesperrt, auch mit richtigem PIN');
delete g.cache['pin_Ben'];
const tok = t.teamLogin('Ben', '4712').token;
ok(tok.length > 20, 'Anmeldung gibt ein Token');
wirft(() => t.teamLaden('falsch'), /neu anmelden/, 'ohne gültiges Token nichts');
let TS = t.teamLaden(tok).S;
eq(TS.personen, [{ name: 'Anna', aktiv: true, typ: 'pool', vertrag: '', lohn: '' }, { name: 'Ben', aktiv: true, typ: 'pool', pensum: 0, ferien: 0, ab: '', vertrag: '', lohn: '' }], 'Team-Sicht: keine PINs, keine Löhne, fremde Dokument-Links leer');
ok(!/4711|4712|5000|28\.8|v-anna/.test(JSON.stringify(TS)), 'nirgends in der Team-Sicht stehen PIN, Lohn oder fremde Links');
eq(TS.stunden.map((e) => e.id), [2, 3], 'nur eigene Stunden');
eq(TS.abw[0].grund, 'Abwesend', 'Grund fremder Abwesenheiten ist verdeckt');
eq(TS.todos.map((x) => x.id), [5], 'eigene To-dos anderer sind nicht sichtbar');
eq([TS.erledigt, TS.mail, TS.ich], [{}, '', 'Ben'], 'fremde Lesehaken und Kernteam-Mail fehlen');

const vVor = k.laden().v.stunden;
TS = t.teamSpeichern(tok, { stunden: [
  { id: 2, p: 'Ben', d: '2026-12-02', von: '07:30', bis: '15:00', pause: 45, s: 'vx' },           // geändert
  { id: 3, p: 'Ben', d: '2026-11-20', von: '08:00', bis: '18:00', pause: 0, s: 'vx' },            // bezahlter Monat: bleibt wie in der DB
  { id: 10, p: 'Anna', d: '2026-12-03', von: '08:00', bis: '12:00', pause: 0, s: 'gibtsnicht' },  // p wird auf Ben gesetzt, Schicht auf Divers
  { id: 11, p: 'Ben', d: '2026-12-04', von: '08:00', bis: '12:00', pause: 0, s: 'ga' },           // Zukunft: abgelehnt
  { id: 12, p: 'Ben', d: '2026-12-03', von: '11:00', bis: '13:00', pause: 0, s: 'ga' },           // überschneidet: abgelehnt
  { id: 1, p: 'Ben', d: '2026-12-01', von: '08:00', bis: '09:00', pause: 0, s: 'ga' }] }).S;      // fremde ID: abgelehnt
eq(TS.stunden.map((e) => [e.id, e.p, e.d, e.bis, e.s].join(' ')).sort(), ['10 Ben 2026-12-03 12:00 div', '2 Ben 2026-12-02 15:00 vx', '3 Ben 2026-11-20 12:00 vx'], 'Stunden: nur Gültiges, bezahlter Monat unverändert');
eq(k.laden().S.stunden.filter((e) => e.p === 'Anna').map((e) => e.id), [1], 'Annas Stunden bleiben unberührt');
ok(k.laden().v.stunden === vVor + 1, 'Team-Schreiben zählt die Version hoch (Kernteam merkt es)');
ok(k.speichern({ stunden: ST }, { stunden: vVor }).konflikt, 'Kernteam mit altem Stand überschreibt die Team-Eingabe nicht');
ok(g.tabs['STUNDEN 2026-12'].rows.some((z) => z.join('|') === 'Ben|2026-12-03|Divers|08:00|12:00|0|4.00'), 'Monats-Tab folgt den Team-Eingaben');

TS = t.teamSpeichern(tok, { wuensche: [{ id: 20, p: 'Anna', art: 'Ferien', von: '2026-12-21', bis: '2026-12-24', bem: 'Skiferien', status: 'Offen' }, { id: 21, art: 'Quatsch', von: '2026-12-30', bis: '2026-12-01', status: 'Angenommen' }, { id: 22, art: 'Frei', von: 'morgen', status: 'Offen' }] }).S;
eq(TS.wuensche, [{ id: 20, p: 'Ben', art: 'Ferien', von: '2026-12-21', bis: '2026-12-24', bem: 'Skiferien', status: 'Offen' }], 'Anfrage: Person erzwungen, selbst «Angenommen» geht nicht, kaputtes Datum fällt weg');
eq([g.mails.length, g.mails[0].an, /Ben · Ferien · 2026-12-21 bis 2026-12-24 · Skiferien/.test(g.mails[0].text)], [1, 'ops@example.org', true], 'Mail an das Kernteam bei neuer Anfrage');
k.speichern({ wuensche: k.laden().S.wuensche.map((w) => Object.assign(w, { status: 'Angenommen' })) }, k.laden().v);
TS = t.teamSpeichern(tok, { wuensche: [] }).S;
eq([TS.wuensche.length, TS.wuensche[0].status, g.mails.length], [1, 'Angenommen', 1], 'Entschiedenes kann die Person nicht mehr zurückziehen, keine zweite Mail');

TS = t.teamSpeichern(tok, { todos: [{ id: 30, text: '  Schuhe mitnehmen  ', person: 'Anna', own: false, sp: true }, { id: 5, text: 'kapern' }, { id: 31, text: '' }],
  erlNeu: { 'e|30': 'x', '5|2026-12-03': 'x', 'n|8|Ben': 'x', 'n|8|Anna': 'x', 'böse': 'x' }, erlWeg: ['n|8|Anna'] }).S;
eq(TS.todos.map((x) => [x.id, x.text, x.person, x.own, x.sp].join('|')), ['5|Paletten richten|Ben|false|false', '30|Schuhe mitnehmen|Ben|true|false'], 'eigene Aufgaben: nur eigene, Task des Kernteams bleibt');
eq(k.laden().S.todos.map((x) => x.id).sort(), [30, 5, 6], 'Annas eigenes To-do bleibt in der Datenbank');
eq(k.laden().S.erledigt, { 'n|8|Anna': '2026-12-03', 'e|30': '2026-12-03', '5|2026-12-03': '2026-12-03', 'n|8|Ben': '2026-12-03' }, 'Haken: eigene gesetzt mit Server-Datum, fremder Lesehaken weder gesetzt noch gelöscht');
TS = t.teamSpeichern(tok, { erlWeg: ['e|30'] }).S;
ok(!('e|30' in k.laden().S.erledigt), 'Haken wieder entfernen');
eq(t.teamFoto(tok, 'drive:f1').slice(0, 23), 'data:image/jpeg;base64,', 'Team liest Foto mit Token');
wirft(() => t.teamFoto('x', 'drive:f1'), /neu anmelden/, 'Foto nicht ohne Token');
k.speichern({ personen: P.map((p) => (p.name === 'Ben' ? Object.assign({}, p, { aktiv: false }) : p)) }, k.laden().v);
wirft(() => t.teamLaden(tok), /neu anmelden/, 'deaktivierte Person: Token gilt nicht mehr');

console.log('t_ops2: ' + n + ' Prüfungen ok');
