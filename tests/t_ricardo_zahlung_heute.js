/* Ricardo Tool 2026-12-17.1: Hinweis «Zahlung heute aktualisiert» (Mo–Fr), gesetzt beim Hochladen des Bank-Exports. Lauf: node tests/t_ricardo_zahlung_heute.js */
const fs = require('fs'), vm = require('vm');
let fehler = 0; const ok = (b, m) => { if (!b) { fehler++; console.log('FEHLER', m); } else console.log('ok', m); };
const props = {};
const pad = n => String(n).padStart(2, '0');
const c = { console, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
  Utilities: { formatDate: (d, tz, f) => { const z = new Date(d.getTime() + 3600000); return f === 'u' ? String(z.getUTCDay() || 7) : z.getUTCFullYear() + '-' + pad(z.getUTCMonth() + 1) + '-' + pad(z.getUTCDate()); } } };
vm.createContext(c); vm.runInContext(fs.readFileSync(__dirname + '/../apps/ricardo/Code.gs', 'utf8'), c);
const D = s => new Date(s);
ok(c.zahlungHeute_(D('2026-12-17T08:00:00Z')) === 'nein', 'Donnerstag ohne Export: nein');
props.BANK_EXPORT = String(D('2026-12-17T06:30:00Z').getTime());
ok(c.zahlungHeute_(D('2026-12-17T15:00:00Z')) === 'ja', 'Donnerstag mit Export heute: ja');
ok(c.zahlungHeute_(D('2026-12-18T07:00:00Z')) === 'nein', 'Freitag, Export vom Vortag: nein');
ok(c.zahlungHeute_(D('2026-12-19T10:00:00Z')) === '', 'Samstag: kein Hinweis');
ok(c.zahlungHeute_(D('2026-12-20T10:00:00Z')) === '', 'Sonntag: kein Hinweis');
props.BANK_EXPORT = String(D('2026-12-16T23:30:00Z').getTime());   // 00:30 Zürcher Zeit am 17.12.
ok(c.zahlungHeute_(D('2026-12-17T09:00:00Z')) === 'ja', 'Zürcher Datum zählt, nicht UTC');
/* bankAbgleich setzt den Stand auch ohne Treffer */
delete props.BANK_EXPORT; c.alleVerkaeufe_ = () => []; const logs = []; c.log_ = (a, b, t) => logs.push(a + ' ' + t);
vm.runInContext('alleVerkaeufe_ = this.alleVerkaeufe_; log_ = this.log_;', c);
const r = c.bankAbgleich([{ datum: '2026-12-17', text: 'Gutschrift', betrag: 10 }]);
ok(!!props.BANK_EXPORT && r.gutschriften === 1, 'bankAbgleich setzt BANK_EXPORT, auch ohne Treffer');
ok(logs.some(x => /Bank-Export 1 Gutschriften/.test(x)), 'Eintrag im Log');
console.log(fehler ? fehler + ' Fehler' : 'Alle Tests bestanden'); process.exit(fehler ? 1 : 0);
