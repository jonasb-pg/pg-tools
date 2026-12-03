/* Ops Tool 1.0.0: Plan lesen, Fehltage, Ersatz & Zusatz, Wünsche, Rollen. Schein-Sheet mit nachgebauter Berechnung. Erfundene Daten.
   Lauf: TZ=Europe/Zurich node tests/t_ops.js */
process.env.TZ = 'Europe/Zurich';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
let n = 0; const ok = (b, m) => { assert.ok(b, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m); n++; };
const D = (y, m, d) => new Date(y, m - 1, d);
const p2 = (x) => (x < 10 ? '0' : '') + x;

function blatt(name, rows) {
  rows = rows || [];
  const s = { name, rows, getLastRow: () => s.zeilen().length, zeilen: () => rows,
    appendRow: (r) => { rows.push(r.slice()); }, setFrozenRows: () => {},
    getRange: (r, c, nr, nc) => {
      nr = nr || 1; nc = nc || 1;
      const lies = () => { const q = s.zeilen(), o = []; for (let i = 0; i < nr; i++) { const z = q[r - 1 + i] || []; o.push(Array.from({ length: nc }, (_, j) => (z[c - 1 + j] == null ? '' : z[c - 1 + j]))); } return o; };
      const rg = { getValues: lies, getDisplayValues: () => lies().map((z) => z.map(String)),
        setValues: (v) => { v.forEach((z, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; z.forEach((w, j) => { rows[r - 1 + i][c - 1 + j] = w; }); }); return rg; },
        setFontWeight: () => rg, setBackground: () => rg };
      return rg;
    } };
  return s;
}
const leer = (k) => Array.from({ length: k }, () => []);

/* Erfundenes Team: Anna, Ben, Cem, Dora, Eva. Schichten wie im echten Sheet. */
const STAMM = [['Personen', '', 'Schichten']].concat([['Anna', '', 'Aussenlager 1'], ['Ben', '', 'Aussenlager 2'], ['Cem', '', 'HQ'], ['Dora', '', 'Logistik'], ['Eva', '', '']]);
const STD = { 'Aussenlager 1': ['Anna', 'Ben', 'Anna', 'Cem', 'Cem'], 'Aussenlager 2': ['Ben', '', 'Ben', '', 'Ben'], HQ: ['Cem', 'Dora', '', 'Anna', ''], Logistik: ['Dora', 'Dora', 'Dora', '', 'Eva'] };
const AUF = { HQ: ['Analyse', 'Boden putzen'], Logistik: ['Abholung'], 'Aussenlager 1': ['Inventarisierung'], 'Aussenlager 2': [] };
const AEND = leer(4).concat(Array.from({ length: 40 }, () => ['', '', '', '', false, '', '', '', '', '', false]));
AEND[3] = ['Person', 'Von', 'Bis (leer = 1 Tag)', 'Grund', 'Halber Tag', '', 'Datum', 'Schicht', 'Person', 'Bemerkung', 'Halber Tag'];
AEND[4] = ['Cem', D(2026, 11, 30), D(2026, 12, 1), 'Ferien', false, '', D(2026, 12, 1), 'HQ', 'Eva', 'Zusatz', false];
AEND[6] = ['Anna', D(2026, 12, 9), '', 'Arzt', true, '', '', '', '', '', false];          // Zeile 6 bleibt frei (Lücke wie im echten Sheet)
const SPEZ = { '2026-12-02|Logistik': 'Lieferwagen in den Service' };
const HEUTE = '2026-12-03', MO0 = D(2026, 11, 30);

/* BERECHNUNG nachgebaut wie die Formel in Spalte J und M: Standardperson, ganztägig abwesend → fehlt; Ersatz nur, wenn die Person nicht ganztägig fehlt. */
function berechnung() {
  const out = leer(5), iso = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const fehl = AEND.slice(4).filter((r) => r[0] && r[1]), ers = AEND.slice(4).filter((r) => r[6] && r[8]);
  const weg = (p, d, halb) => fehl.filter((f) => f[0] === p && f[1] <= d && (f[2] || f[1]) >= d && (halb === undefined || f[4] === halb)).length;
  for (let w = 0; w < 12; w++) for (let t = 0; t < 5; t++) {
    const d = new Date(MO0.getFullYear(), MO0.getMonth(), MO0.getDate() + w * 7 + t);
    ['Aussenlager 1', 'Aussenlager 2', 'HQ', 'Logistik'].forEach((s) => {
      const p = STD[s][t], alle = p ? weg(p, d) : 0, halb = p ? weg(p, d, true) : 0;
      const st = !p || alle - halb > 0 ? '' : p + (halb > 0 ? ' (0.5)' : '');
      const e = ers.filter((x) => +x[6] === +d && x[7] === s && weg(x[8], d, false) === 0).map((x) => x[8] + (x[10] === true ? ' (0.5)' : ''));
      const x = [st].concat(e).filter(String).join(', ');
      const z = []; z[7] = d; z[8] = s; z[9] = x || (p ? 'OFFEN' : ''); z[10] = AUF[s].join('\n'); z[11] = SPEZ[iso(d) + '|' + s] || ''; z[12] = p && alle - halb > 0 ? p : '';
      z[0] = d; out.push(z);
    });
  }
  return out;
}
const tabs = {
  STAMMDATEN: blatt('STAMMDATEN', STAMM.concat(leer(60))), 'ÄNDERUNGEN': blatt('ÄNDERUNGEN', AEND),
  'CHECK-IN': blatt('CHECK-IN', [['Check-in'], ['Datum'], [], ['Neue Infos'], ['Brocki immer scannen'], ['Paletten stapeln'], [], ['nicht mehr']]),
  BERECHNUNG: Object.assign(blatt('BERECHNUNG'), {}),
};
tabs.BERECHNUNG.zeilen = berechnung;
let neu = [];
const ss = { getSheetByName: (x) => tabs[x] || null, getSheets: () => Object.keys(tabs), insertSheet: (x) => { neu.push(x); return (tabs[x] = blatt(x)); } };
let MAIL = 'chef@beispiel.ch', JETZT = new Date(2026, 11, 3, 13, 30);
const fmt = (d, f) => f.replace('yyyy', d.getFullYear()).replace('MM', p2(d.getMonth() + 1)).replace('dd', p2(d.getDate())).replace('HH', p2(d.getHours())).replace('mm', p2(d.getMinutes()));
const RealDate = Date;
class FDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(JETZT.getTime()); } static now() { return JETZT.getTime(); } }
const c = { console, Date: FDate,
  SpreadsheetApp: { openById: () => ss, flush: () => {} },
  Utilities: { formatDate: (d, tz, f) => fmt(d, f) },
  Session: { getActiveUser: () => ({ getEmail: () => MAIL }) },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) } };
vm.createContext(c);
vm.runInContext(fs.readFileSync(__dirname + '/../apps/ops/Code.gs', 'utf8'), c);
const wirft = (f, teil, m) => { let t = ''; try { f(); } catch (e) { t = e.message; } ok(t.indexOf(teil) >= 0, m + ' → «' + t + '»'); };

// Datumshilfen
eq([c.kw_('2026-11-30'), c.kw_('2026-12-28'), c.kw_('2027-01-04'), c.kw_('2026-01-01')], [49, 53, 1, 1], 'ISO-Kalenderwochen');
eq([c.montag_('2026-12-03'), c.montag_('2026-12-06'), c.plusTage_('2026-12-31', 1), c.wochentag_('2026-12-05')], ['2026-11-30', '2026-11-30', '2027-01-01', 5], 'Montag, Jahreswechsel, Wochentag');
eq([c.datum_('2026-02-30'), c.datum_('26-12-03'), c.ch_('2026-12-03')], [null, null, '03.12.2026'], 'ungültige Daten');
eq(c.tageZwischen_('2026-10-20', '2026-10-30'), 10, 'Tage über die Zeitumstellung');

// Rollen: Kernteam aus Tab TOOL, erster Aufruf legt die Tabs an
MAIL = 'jonas.b@pretty-good.ch';
let s = c.start('');
eq(neu.sort(), ['INFOS', 'LINKS', 'TOOL', 'WÜNSCHE'], 'fehlende Tabs werden angelegt');
ok(s.kern === true && s.fehltage.length === 2 && s.ersatz.length === 1, 'Kernteam sieht Änderungen');
eq(tabs.TOOL.rows[1].slice(0, 2), ['KERNTEAM', 'jonas.b@pretty-good.ch'], 'Standardwert im Tab TOOL');
tabs.TOOL.rows[1][1] = 'chef@beispiel.ch, Zwei@Beispiel.ch';
MAIL = 'zwei@beispiel.ch'; ok(c.start('').kern === true, 'Kernteam: Gross-/Kleinschreibung egal');
MAIL = 'team@beispiel.ch'; s = c.start('Anna');
ok(s.kern === false && s.fehltage === undefined && s.pensen === undefined && s.sheetUrl === undefined, 'Team sieht keine Planungsdaten');
MAIL = ''; ok(c.start('').kern === false, 'ohne Mail kein Kernteam');

// Plan
MAIL = 'team@beispiel.ch'; s = c.start('Anna');
eq(s.schichten, ['Logistik', 'HQ', 'Aussenlager 1', 'Aussenlager 2'], 'Reihenfolge wie im Kalender');
eq(s.personen, ['Anna', 'Ben', 'Cem', 'Dora', 'Eva'], 'Personen');
eq([s.wochen.length, s.wochen[0].mo, s.wochen[0].kw, s.wochen[0].tage.length], [9, '2026-11-30', 49, 5], 'aktuelle Woche plus 8');
const tag = (d, src) => { let r; (src || s).wochen.forEach((w) => w.tage.forEach((t) => { if (t.d === d) r = t; })); return r; };
const sch = (d, x, src) => tag(d, src).schichten.filter((y) => y.s === x)[0];
eq(sch('2026-11-30', 'HQ'), { s: 'HQ', wer: 'OFFEN', auf: ['Analyse', 'Boden putzen'], spez: '', fehlt: 'Cem' }, 'Cem fehlt → HQ offen');
eq(sch('2026-12-01', 'HQ').wer, 'Dora, Eva', 'Zusatz erscheint');
eq(sch('2026-12-02', 'Logistik').spez, 'Lieferwagen in den Service', 'Spezial');
eq(sch('2026-12-09', 'Aussenlager 1').wer, 'Anna (0.5)', 'halber Tag');
eq(tag('2026-11-30').abw, [{ p: 'Cem', halb: false }], 'Team sieht Abwesende ohne Grund');
eq(tag('2026-12-09').abw, [{ p: 'Anna', halb: true }], 'halbe Abwesenheit');
eq(s.infos, ['Brocki immer scannen', 'Paletten stapeln'], 'Neue Infos aus CHECK-IN');
MAIL = 'chef@beispiel.ch'; s = c.start('');
eq(tag('2026-11-30').abw, [{ p: 'Cem', halb: false, grund: 'Ferien' }], 'Kernteam sieht den Grund');

// Fehltag: Schutz
MAIL = 'team@beispiel.ch';
wirft(() => c.fehltagSpeichern({ person: 'Ben', von: '2026-12-07' }, false, ''), 'nur das Kernteam', 'Team darf keine Fehltage eintragen');
wirft(() => c.ersatzSpeichern({ person: 'Ben', datum: '2026-12-07', schicht: 'HQ' }, false, ''), 'nur das Kernteam', 'Team darf keinen Ersatz eintragen');
wirft(() => c.aenderungLoeschen('fehltag', 5, { person: 'Cem', von: '2026-11-30' }, ''), 'nur das Kernteam', 'Team darf nicht löschen');
wirft(() => c.wunschEntscheiden('W-1', 'Angenommen', '', false, ''), 'nur das Kernteam', 'Team darf nicht entscheiden');
MAIL = 'chef@beispiel.ch';
wirft(() => c.fehltagSpeichern({ person: 'Zora', von: '2026-12-07' }, false, ''), 'Person wählen', 'unbekannte Person');
wirft(() => c.fehltagSpeichern({ person: 'Ben', von: '' }, false, ''), 'gültiges Datum', 'ohne Datum');
wirft(() => c.fehltagSpeichern({ person: 'Ben', von: '2026-12-08', bis: '2026-12-07' }, false, ''), 'liegt vor', 'Bis vor Von');
wirft(() => c.fehltagSpeichern({ person: 'Ben', von: '2026-12-07', bis: '2026-12-08', halb: true }, false, ''), 'halber Tag', 'halber Tag nur einzeln');
// Der Fall vom 03.12.2026: falsches Jahr im «Bis»
let r = c.fehltagSpeichern({ person: 'Ben', von: '2026-12-07', bis: '2027-12-07', grund: 'Frei' }, false, '');
ok(r.frage && r.frage.indexOf('366 Tage') >= 0 && !r.ok, 'ein Jahr Abwesenheit → Rückfrage: ' + r.frage);
eq(AEND[5].slice(0, 4), ['', '', '', ''], 'ohne Bestätigung nichts geschrieben');
ok(c.fehltagSpeichern({ person: 'Ben', von: '2026-11-01' }, false, '').frage.indexOf('Vergangenheit') >= 0, 'Vergangenheit → Rückfrage');
ok(c.fehltagSpeichern({ person: 'Cem', von: '2026-12-01' }, false, '').frage.indexOf('bereits als abwesend') >= 0, 'Überschneidung → Rückfrage');
// Fehltag: schreiben
r = c.fehltagSpeichern({ person: 'Ben', von: '2026-12-07', bis: '2026-12-09', grund: 'Ferien' }, false, '');
ok(r.ok && /Jetzt offen: 07\.12\. Aussenlager 2, 08\.12\. Aussenlager 1, 09\.12\. Aussenlager 2\./.test(r.meldung), 'Meldung nennt offene Schichten: ' + r.meldung);
eq([AEND[5][0], +AEND[5][1], +AEND[5][2], AEND[5][3], AEND[5][4]], ['Ben', +D(2026, 12, 7), +D(2026, 12, 9), 'Ferien', false], 'in die erste freie Zeile (6) geschrieben, Datum als Mitternacht');
eq(AEND[5].slice(6, 11), ['', '', '', '', false], 'Block Ersatz in derselben Zeile unberührt');
eq(sch('2026-12-08', 'Aussenlager 1', r.daten).wer, 'OFFEN', 'frische Daten kommen mit');
r = c.fehltagSpeichern({ person: 'Eva', von: '2026-12-11', bis: '2026-12-11', grund: 'Frei' }, false, '');
eq([AEND[7][0], AEND[7][2]], ['Eva', ''], 'gleiches Bis wie Von → Bis bleibt leer; Zeile 8, weil 7 belegt');
r = c.fehltagSpeichern({ person: 'Dora', von: '2026-12-10', grund: 'Arzt', halb: true }, false, '');
ok(r.ok && r.meldung === 'Fehltag eingetragen.' && AEND[8][4] === true, 'halber Tag: keine offene Schicht gemeldet');

// Ersatz & Zusatz
wirft(() => c.ersatzSpeichern({ datum: '2026-12-05', schicht: 'HQ', person: 'Eva' }, false, ''), 'Wochenende', 'Wochenende');
wirft(() => c.ersatzSpeichern({ datum: '2026-12-07', schicht: 'Lager 9', person: 'Eva' }, false, ''), 'Schicht wählen', 'unbekannte Schicht');
wirft(() => c.ersatzSpeichern({ datum: '2026-12-08', schicht: 'Aussenlager 1', person: 'Ben' }, false, ''), 'als abwesend eingetragen', 'abwesende Person als Ersatz');
wirft(() => c.ersatzSpeichern({ datum: '2026-12-01', schicht: 'HQ', person: 'Eva' }, false, ''), 'schon eingetragen', 'doppelt');
ok(c.ersatzSpeichern({ datum: '2026-11-30', schicht: 'HQ', person: 'Eva' }, false, '').frage.indexOf('Vergangenheit') >= 0, 'Vergangenheit → Rückfrage');
ok(c.ersatzSpeichern({ datum: '2027-06-01', schicht: 'HQ', person: 'Eva' }, false, '').frage.indexOf('ausserhalb der Wochen') >= 0, 'ausserhalb des Plans → Rückfrage');
r = c.ersatzSpeichern({ datum: '2026-12-08', schicht: 'Aussenlager 1', person: 'Eva', bemerkung: 'Ersatz für Ben' }, false, '');
ok(r.ok, 'Ersatz gespeichert');
eq([+AEND[5][6], AEND[5][7], AEND[5][8], AEND[5][9], AEND[5][10], AEND[5][0]], [+D(2026, 12, 8), 'Aussenlager 1', 'Eva', 'Ersatz für Ben', false, 'Ben'], 'erste freie Zeile im Block Ersatz, Fehltag daneben bleibt');
eq(sch('2026-12-08', 'Aussenlager 1', r.daten), { s: 'Aussenlager 1', wer: 'Eva', auf: ['Inventarisierung'], spez: '', fehlt: 'Ben' }, 'Schicht ist besetzt');
r = c.ersatzSpeichern({ datum: '2026-12-10', schicht: 'HQ', person: 'Dora', halb: true }, false, '');
eq(sch('2026-12-10', 'HQ', r.daten).wer, 'Anna, Dora (0.5)', 'halbe Abwesenheit sperrt den Zusatz nicht');

// Löschen
wirft(() => c.aenderungLoeschen('fehltag', 6, { person: 'Eva', von: '2026-12-07' }, ''), 'geändert', 'falsche Zeile wird nicht geleert');
wirft(() => c.aenderungLoeschen('ersatz', 6, { person: 'Eva', datum: '2026-12-09' }, ''), 'geändert', 'falsches Datum wird nicht geleert');
r = c.aenderungLoeschen('fehltag', 6, { person: 'Ben', von: '2026-12-07' }, '');
eq([AEND[5].slice(0, 5), AEND[5][8]], [['', '', '', '', false], 'Eva'], 'Fehltag geleert, Ersatz daneben bleibt');
r = c.aenderungLoeschen('ersatz', 6, { person: 'Eva', datum: '2026-12-08' }, '');
eq(AEND[5].slice(6, 11), ['', '', '', '', false], 'Ersatz geleert');
eq(sch('2026-12-08', 'Aussenlager 1', r.daten).wer, 'Ben', 'Plan wieder wie vorher');

// Wünsche
MAIL = 'team@beispiel.ch';
wirft(() => c.wunschSenden({ person: '', grund: 'Frei', von: '2026-12-14' }, ''), 'Namen wählen', 'ohne Name');
wirft(() => c.wunschSenden({ person: 'Anna', grund: 'Party', von: '2026-12-14' }, 'Anna'), 'Frei» oder «Ferien', 'unbekannte Art');
wirft(() => c.wunschSenden({ person: 'Anna', grund: 'Frei', von: '2026-12-01' }, 'Anna'), 'Vergangenheit', 'Vergangenheit');
wirft(() => c.wunschSenden({ person: 'Anna', grund: 'Ferien', von: '2026-12-14', bis: '2027-12-14' }, 'Anna'), 'mehr als 60 Tage', 'falsches Jahr');
r = c.wunschSenden({ person: 'Anna', grund: 'Ferien', von: '2026-12-14', bis: '2026-12-16', bemerkung: 'Skiferien' }, 'Anna');
ok(r.ok && r.daten.wuensche.length === 1 && r.daten.wuensche[0].id === 'W-1' && r.daten.wuensche[0].status === 'Offen', 'Wunsch W-1 gespeichert');
wirft(() => c.wunschSenden({ person: 'Anna', grund: 'Ferien', von: '2026-12-14', bis: '2026-12-16' }, 'Anna'), 'schon gesendet', 'doppelt');
c.wunschSenden({ person: 'Ben', grund: 'Frei', von: '2026-12-18', halb: true }, 'Ben');
c.wunschSenden({ person: 'Anna', grund: 'Frei', von: '2026-12-21' }, 'Anna');
eq(c.start('Anna').wuensche.map((w) => w.id), ['W-3', 'W-1'], 'Anna sieht nur ihre Wünsche, neueste zuerst');
eq(c.start('').wuensche, [], 'ohne Name keine Wünsche');
eq(AEND.filter((x) => x[0] === 'Anna').length, 1, 'ein Wunsch ist noch kein Fehltag');
wirft(() => c.wunschZurueckziehen('W-2', 'Anna', 'Anna'), 'nicht gefunden', 'fremden Wunsch nicht zurückziehen');
r = c.wunschZurueckziehen('W-3', 'Anna', 'Anna');
eq(r.daten.wuensche[0].status, 'Zurückgezogen', 'zurückgezogen');
MAIL = 'chef@beispiel.ch';
eq(c.start('').wuensche.map((w) => w.id), ['W-3', 'W-2', 'W-1'], 'Kernteam sieht alle');
wirft(() => c.wunschEntscheiden('W-3', 'Angenommen', '', false, ''), 'schon entschieden', 'zurückgezogenen nicht annehmen');
wirft(() => c.wunschEntscheiden('W-1', 'Vielleicht', '', false, ''), 'Unbekannter Entscheid', 'unbekannter Entscheid');
r = c.wunschEntscheiden('W-1', 'Angenommen', 'Viel Spass', false, '');
ok(r.ok && /Jetzt offen: 14\.12\. Aussenlager 1, 16\.12\. Aussenlager 1\./.test(r.meldung), 'Annahme meldet offene Schichten: ' + r.meldung);
eq([AEND[5][0], +AEND[5][1], +AEND[5][2], AEND[5][3]], ['Anna', +D(2026, 12, 14), +D(2026, 12, 16), 'Ferien'], 'Annahme trägt den Fehltag ein');
eq(tabs['WÜNSCHE'].rows[1].slice(8, 10).concat(tabs['WÜNSCHE'].rows[1][11]), ['Angenommen', 'chef@beispiel.ch', 'Viel Spass'], 'Status, Entscheider, Antwort');
r = c.wunschEntscheiden('W-2', 'Abgelehnt', 'Lagerverkauf', false, '');
ok(r.ok && AEND.filter((x) => x[0] === 'Ben').length === 0, 'Ablehnung schreibt keinen Fehltag');
MAIL = 'team@beispiel.ch';
eq(c.start('Ben').wuensche.map((w) => [w.status, w.antwort, w.halb]), [['Abgelehnt', 'Lagerverkauf', true]], 'Ben sieht die Antwort');

// Links
tabs.LINKS.rows.push(['Handbuch', 'https://example.org/handbuch', 'Abläufe', 'Alle'], ['Löhne', 'https://example.org/lohn', '', 'Kernteam'], ['Kaputt', 'javascript:alert(1)', '', 'Alle'], ['', 'https://example.org/x', '', '']);
eq(c.start('').links.map((l) => l.titel), ['Handbuch'], 'Team: nur Links für alle, nur http(s)');
MAIL = 'chef@beispiel.ch';
eq(c.start('').links.map((l) => l.titel), ['Handbuch', 'Löhne'], 'Kernteam sieht auch Kernteam-Links');

// Infos (Türcode usw.): Werte kommen nur aus dem Sheet
tabs.INFOS.rows.push(['Türcode HQ', 'Beispiel 0000', 'Ja', 'Alle'], ['WLAN', 'Netz Beispiel', '', ''], ['Tresor', 'nur Leitung', 'ja', 'Kernteam'], ['Leer', '', '', '']);
eq(c.start('').wissen, [{ titel: 'Türcode HQ', inhalt: 'Beispiel 0000', verdeckt: true, kern: false }, { titel: 'WLAN', inhalt: 'Netz Beispiel', verdeckt: false, kern: false }, { titel: 'Tresor', inhalt: 'nur Leitung', verdeckt: true, kern: true }], 'Kernteam sieht alle Infos');
MAIL = 'team@beispiel.ch';
eq(c.start('').wissen.map((i) => i.titel), ['Türcode HQ', 'WLAN'], 'Team sieht keine Kernteam-Infos');
MAIL = 'chef@beispiel.ch';

// Englisch: Meldungen in der gewählten Sprache, Daten im Sheet bleiben deutsch
r = c.fehltagSpeichern({ person: 'Dora', von: '2026-12-21', bis: '2027-12-21', grund: 'Frei' }, false, '', 'en');
ok(/The absence lasts 366 days .* Save anyway\?/.test(r.frage), 'EN: Rückfrage ' + r.frage);
wirft(() => c.ersatzSpeichern({ datum: '2026-12-05', schicht: 'HQ', person: 'Eva' }, false, '', 'en'), 'is a weekend', 'EN: Fehler');
r = c.fehltagSpeichern({ person: 'Dora', von: '2026-12-21', grund: 'Frei' }, false, '', 'en');
ok(r.meldung === 'Absence saved. Now open: 21.12. Logistik.', 'EN: Meldung ' + r.meldung);
r = c.aenderungLoeschen('fehltag', AEND.findIndex((x) => x[0] === 'Dora' && +x[1] === +D(2026, 12, 21)) + 1, { person: 'Dora', von: '2026-12-21' }, '', 'en');
ok(r.meldung === 'Entry deleted.', 'EN: gelöscht');
wirft(() => c.fehltagSpeichern({ person: 'Zora', von: '2026-12-07' }, false, ''), 'Bitte eine Person wählen', 'ohne Sprache wieder deutsch');

// Log
const lg = tabs['TOOL LOG'].rows.slice(1).map((x) => x[2]);
ok(lg.indexOf('Fehltag eingetragen') >= 0 && lg.indexOf('Fehltag gelöscht') >= 0 && lg.indexOf('Wunsch angenommen') >= 0 && lg.indexOf('Wunsch gesendet') >= 0, 'Log geführt (' + lg.length + ' Einträge)');

/* 1.2.0 Öffentlicher Link «Ops Team»: dasselbe Script plus Modus.gs, auf demselben Sheet */
const c2 = { console, Date: FDate, SpreadsheetApp: c.SpreadsheetApp, Utilities: c.Utilities, Session: c.Session, LockService: c.LockService };
vm.createContext(c2);
vm.runInContext(fs.readFileSync(__dirname + '/../apps/ops-team/Modus.gs', 'utf8') + '\n' + fs.readFileSync(__dirname + '/../apps/ops/Code.gs', 'utf8'), c2);
ok(c.start('').oeffentlich === false, 'Kernteam-Projekt: nicht öffentlich');
MAIL = 'chef@beispiel.ch';
let o = c2.start('Anna');
ok(o.oeffentlich === true && o.kern === false, 'öffentlich: auch ein Kernteam-Konto plant dort nicht');
ok(o.fehltage === undefined && o.ersatz === undefined && o.pensen === undefined && o.sheetUrl === undefined, 'öffentlich: keine Planungsdaten, kein Sheet-Link');
eq(o.wissen.map((i) => i.titel), ['WLAN'], 'öffentlich: verdeckte Infos (Türcode) und Kernteam-Infos werden nicht ausgeliefert');
ok(c.start('').wissen.some((i) => i.titel === 'Türcode HQ'), 'Kernteam-Link zeigt den Türcode weiterhin');
ok(o.wochen.length === c.start('').wochen.length && JSON.stringify(o).indexOf('Arzt') < 0, 'öffentlich: Plan sichtbar, Gründe der Fehltage nicht');
const vorher = JSON.stringify(tabs['ÄNDERUNGEN'].rows);
[['fehltagSpeichern', [{ person: 'Anna', von: '2026-12-10', grund: 'Frei' }, true, '', 'de']], ['ersatzSpeichern', [{ datum: '2026-12-10', schicht: 'HQ', person: 'Eva' }, true, '', 'de']],
  ['aenderungLoeschen', ['fehl', 5, '', '', 'de']], ['wunschEntscheiden', ['W-1', 'Angenommen', '', true, '', 'de']]].forEach(([f, a]) => { assert.throws(() => c2[f](...a), /nur das Kernteam/, f); n++; });
eq(JSON.stringify(tabs['ÄNDERUNGEN'].rows), vorher, 'öffentlich: Planung unverändert');
MAIL = '';
const w0 = tabs['WÜNSCHE'].rows.length;
let r2 = c2.wunschSenden({ person: 'Eva', grund: 'Frei', von: '2026-12-21' }, 'Eva', 'de');
ok(r2.ok && tabs['WÜNSCHE'].rows.length === w0 + 1 && r2.daten.wuensche[0].person === 'Eva' && r2.daten.kern === false, 'öffentlich: Wunsch senden geht ohne Konto');
MAIL = 'chef@beispiel.ch'; ok(c.start('').wuensche.some((w) => w.person === 'Eva' && w.von === '2026-12-21' && w.status === 'Offen'), 'Kernteam sieht den Wunsch aus dem öffentlichen Link');
MAIL = '';
ok(c2.wunschZurueckziehen(r2.daten.wuensche[0].id, 'Eva', 'Eva', 'de').ok, 'öffentlich: eigenen Wunsch zurückziehen');
assert.throws(() => c2.wunschSenden({ person: 'Niemand', grund: 'Frei', von: '2026-12-21' }, '', 'de'), /Namen wählen/, 'unbekannter Name'); n++;
for (let i = 0; i < 10; i++) c2.wunschSenden({ person: 'Eva', grund: 'Frei', von: '2027-01-' + p2(4 + i) }, 'Eva', 'de');
assert.throws(() => c2.wunschSenden({ person: 'Eva', grund: 'Frei', von: '2027-02-01' }, 'Eva', 'de'), /10 offene Wünsche/, 'höchstens 10 offene Wünsche pro Person'); n++;
ok(c2.wunschSenden({ person: 'Dora', grund: 'Ferien', von: '2027-02-01', bis: '2027-02-05' }, 'Dora', 'en').meldung === 'Request sent. The core team will get back to you.', 'andere Person nicht betroffen; Englisch');
console.log('OK ' + n + ' Prüfungen');
