/* Ricardo Tool, Umbau 07.12.2026 (Entscheide Jonas): Enddatum pro Nachtlauf (Vorgabe Donnerstag 19.00), Bildprüfung beim Einplanen, Mindeststartpreis CHF 40
   fürs erste Listing, Gewicht gegen Versandklasse, Neu listen minus 20 % (ohne Mindestpreis), danach anderer Kanal, Posteingang nach 7 Tagen, Rückstau, Modell.
   Erfundene Daten. Lauf: node tests/t_ricardo_0712.js (RICARDO_CODE=apps/ricardo-test/Code.gs für die Testversion) */
const h = require('./t_ricardo_p2410_hilfe.js');
const { ok, wirft, KOMPLETT, ana } = h;
/* Sandbox mit Auktionsende Donnerstag 19:00 und Zeitzonen-Format «XXX» (fehlt in der gemeinsamen Sandbox) */
function sandbox(opt) {
  opt = opt || {}; opt.einst = Object.assign({ 'Auktionsende': 'Donnerstag 19:00' }, opt.einst || {});
  const S = h.sandbox(opt), f = S.ctx.Utilities.formatDate;
  S.ctx.Utilities.formatDate = (d, tz, fm) => fm === 'XXX' ? (() => { const o = -d.getTimezoneOffset(), a = Math.abs(o); return (o >= 0 ? '+' : '-') + ('0' + Math.floor(a / 60)).slice(-2) + ':' + ('0' + a % 60).slice(-2); })() : f(d, tz, fm.replace("'T'", 'T'));
  return S;
}
const L1 = 'https://www.ricardo.ch/de/a/toaster-1111111111/';

/* Gewicht gegen Versandklasse */
let S = sandbox();
ok(S.c("gewichtWarnung_('Gewicht 2 bis 3 kg, Farbe Schwarz', 'PostPac B-Post bis 2 kg')") === 'Gewicht laut Beschrieb 3 kg, Versandklasse bis 2 kg', 'Gewicht über der Klasse: Warnung');
ok(S.c("gewichtWarnung_('Gewicht: 325 g', 'PostPac B-Post bis 2 kg')") === '', 'Gramm: keine Warnung');
ok(S.c("gewichtWarnung_('Belastbar bis 120 kg, 1,8 kg', '0-2kg / PostPac B-Post')") !== '', 'Klasse aus der Analyse («0-2kg»)');
ok(S.c("gewichtWarnung_('1,5 kg', 'PostPac B-Post bis 2 kg')") === '', 'unter der Grenze: nichts');

/* Enddatum */
const next = S.c('auktionsende_()');
ok(next && /^Do /.test(next.text), 'Vorgabe: nächster Donnerstag');
const d0 = S.c("agentEnde_('')"); ok(d0 instanceof S.ctx.Date ? true : !!d0, 'leer: nächstes Auktionsende');
ok(S.c("agentEnde_('')").getTime() === next.ms, 'leer = Auktionsende aus der Einstellung');
wirft(() => S.c("agentEnde_('2020-01-01T19:00')"), /mindestens 24 Stunden/, 'Vergangenheit abgelehnt');
const in3 = new Date(Date.now() + 3 * 86400000), p = n => ('0' + n).slice(-2), iso = in3.getFullYear() + '-' + p(in3.getMonth() + 1) + '-' + p(in3.getDate()) + 'T18:30';
ok(Math.abs(S.c("agentEnde_('" + iso + "')").getTime() - new Date(iso + ':00').getTime()) < 86400000, 'eigenes Enddatum gilt');

/* Einplanen mit Enddatum, Bildprüfung ohne Modell = keine */
S = sandbox({ einst: { 'Mindestanzahl Fotos': '1', 'KI-Modell Bildprüfung': '' } });
S.listing(Object.assign({ 'PG-ID': 'PG-300', 'Status': 'Bereit', 'Quelle Tab': 'Analyse', 'Analyse-Nr': 'A-300', 'Foto-Ordner': 'https://drive.google.com/drive/folders/abc' }, KOMPLETT, { 'Startpreis CHF': 90, 'Quelle Tab': 'Analyse' }));
let r = S.c("agentEinplanen('PG-300', '" + iso + "')");
ok(r.ok, 'eingeplant [' + JSON.stringify(r) + ']');
let z = S.zeile('PG-300');
ok(z['Agent'] === 'Eingeplant' && z['Agent Ende'] && Math.abs(new Date(z['Agent Ende']).getTime() - new Date(iso + ':00').getTime()) < 86400000, 'Agent Ende gespeichert');
let d = S.c('agentDaten()');
ok(d.eingeplant.length === 1 && d.eingeplant[0].ende && d.ende && /T19:00$/.test(d.ende.iso), 'Kachel zeigt Ende und Vorgabe Do 19.00');
S.c("agentEntfernen('PG-300')"); z = S.zeile('PG-300');
ok(!z['Agent'] && !z['Agent Ende'], 'Entfernen leert auch das Ende');

/* Bildprüfung mit Modell, aber ohne Schlüssel: kurzer Grund, Einplanen klappt trotzdem */
S = sandbox({ einst: { 'Mindestanzahl Fotos': '1', 'KI-Modell Bildprüfung': 'claude-sonnet-5-5' } });
S.listing(Object.assign({ 'PG-ID': 'PG-300', 'Status': 'Bereit' }, KOMPLETT, { 'Startpreis CHF': 90, 'Quelle Tab': 'Analyse', 'Foto-Ordner': 'https://drive.google.com/drive/folders/abc' }));
r = S.c("agentEinplanen('PG-300', '')");
ok(r.ok && /kein Claude-Schlüssel/.test(r.befund) && /^Prüfung: Bildprüfung nicht möglich/.test(S.zeile('PG-300')['Agent Hinweis']), 'ohne Schlüssel: Hinweis, eingeplant');
/* mit Schlüssel und Fotos: Antwort der KI landet als Befund */
S.PROPS.ANTHROPIC_API_KEY = 'k';
S.ctx.DriveApp = { getFolderById: () => { const f = [{ getName: () => '2 Weitere PG-300.jpg' }, { getName: () => '1 Hauptbild PG-300.jpg' }].map(x => Object.assign(x, { getMimeType: () => 'image/jpeg', getBlob: () => ({ getContentType: () => 'image/jpeg', getBytes: () => [1, 2, 3] }) })); let i = 0; return { getFiles: () => ({ hasNext: () => i < f.length, next: () => f[i++] }) }; } };
S.urlAntwort = (url, o) => { S.letzte = JSON.parse(o.payload); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ content: [{ type: 'text', text: '```json\n{"ok": false, "befunde": ["Fotos zeigen die Ware ausgepackt, Zustand sagt versiegelt."]}\n```' }] }) }; };
S.c("agentEntfernen('PG-300')");
r = S.c("agentEinplanen('PG-300', '')");
ok(r.ok && /ausgepackt/.test(S.zeile('PG-300')['Agent Hinweis']), 'Befund der Bildprüfung im Hinweis');
ok(S.letzte.model === 'claude-sonnet-5-5' && S.letzte.messages[0].content[0].type === 'image' && S.letzte.messages[0].content.length === 3, 'Hauptbild zuerst, zwei Bilder plus Text');

/* Mindeststartpreis CHF 40 fürs erste Listing, nicht beim Neu-Listen */
S = sandbox({ ana: [ana('PG-300', 'Stihl GTA 26').map((x, i) => i === 8 ? 25 : (i === 13 ? 5 : x))], einst: { 'Mindestanzahl Fotos': '1' } });
d = S.c('agentDaten()');
ok(/Startpreis unter CHF 40/.test(d.kandidaten.filter(k => k.id === 'PG-300')[0].grund), 'Analyse-Stück unter CHF 40 gesperrt');
S = sandbox({ einst: { 'Mindestanzahl Fotos': '1' } });
S.listing(Object.assign({ 'PG-ID': 'PG-301', 'Status': 'Bereit', 'Entscheid unverkauft': 'Neu listen' }, KOMPLETT, { 'Startpreis CHF': 24, 'Quelle Tab': 'Analyse', 'Analyse-Nr': 'A-301', 'Foto-Ordner': 'https://drive.google.com/drive/folders/x' }));
d = S.c('agentDaten()');
ok(!/Startpreis/.test((d.kandidaten.filter(k => k.id === 'PG-301')[0] || {}).grund || ''), 'Neu listen: kein Mindestpreis');

/* Neu listen: minus 20 % beim ersten, danach Empfehlung anderer Kanal */
S = sandbox();
S.listing(Object.assign({ 'PG-ID': 'PG-100', 'Status': 'Unverkauft', 'Ricardo-Link': L1 }, KOMPLETT, { 'Startpreis CHF': 50 }));
let info = S.c("unverkauftInfo_({ 'Ricardo-Link': '" + L1 + "', 'Frühere Links': '', 'Startpreis CHF': 50 })");
ok(info.empfehlung === 'Neu listen' && info.neuPreis === 40, 'erster Lauf: neu listen für CHF 40');
S.c("entscheidUnverkauft('PG-100', 'Neu listen')");
ok(S.zeile('PG-100')['Status'] === 'Bereit' && Number(S.zeile('PG-100')['Startpreis CHF']) === 40 && S.log(/Neu listen: Startpreis/), 'Startpreis auf CHF 40 gesenkt, im Log');
info = S.c("unverkauftInfo_({ 'Ricardo-Link': 'https://www.ricardo.ch/de/a/x-2222222222/', 'Frühere Links': '" + L1 + "', 'Startpreis CHF': 40 })");
ok(info.empfehlung === 'Anderer Kanal' && info.laeufe === 2, 'nach zwei Läufen: anderer Kanal');
S = sandbox();
S.listing(Object.assign({ 'PG-ID': 'PG-100', 'Status': 'Unverkauft', 'Ricardo-Link': 'https://www.ricardo.ch/de/a/x-2222222222/', 'Frühere Links': L1 }, KOMPLETT, { 'Startpreis CHF': 40 }));
S.c("entscheidUnverkauft('PG-100', 'Neu listen')");
ok(Number(S.zeile('PG-100')['Startpreis CHF']) === 40, 'dritter Lauf von Hand: Preis bleibt');

/* Posteingang: älter als 7 Tage automatisch erledigt, Preisvorschläge bleiben */
S = sandbox();
const alt = new Date(Date.now() - 10 * 86400000), frisch = new Date(Date.now() - 2 * 86400000);
const I = S.c('I_COLS'), zeile = o => S.PE.d.push(I.map(k => o[k] ?? ''));
zeile({ ID: 'B1', Eingang: alt, Art: 'Bewertung', Status: 'Offen' }); zeile({ ID: 'F1', Eingang: alt, Art: 'Frage', Status: 'Offen' });
zeile({ ID: 'F2', Eingang: frisch, Art: 'Frage', Status: 'Offen' }); zeile({ ID: 'P1', Eingang: alt, Art: 'Preisvorschlag', Status: 'Offen' });
ok(S.c('posteingangAufraeumen_()') === 2, 'zwei alte Einträge erledigt');
ok(S.pe('B1')['Status'] === 'Automatisch erledigt' && S.pe('F1')['Erledigt von'] === 'Regel 7 Tage' && S.pe('F2')['Status'] === 'Offen' && S.pe('P1')['Status'] === 'Offen', 'frische Fragen und Preisvorschläge bleiben offen');

/* Rückstau */
S = sandbox({ ana: [ana('PG-300', 'Stihl GTA 26', new Date(2026, 10, 3)), ana('PG-301', 'Bosch', new Date(2026, 9, 28))] });
const rs = S.c('rueckstau_()');
ok(rs && rs.anzahl === 2 && rs.aeltestes === '28.10.2026', 'Rückstau zählt bereite Stücke und zeigt das älteste [' + JSON.stringify(rs) + ']');

/* Modell */
ok(S.c("DEFAULTS.filter(function (d) { return d[0] === 'Claude-Modell'; })[0][1]") === 'claude-haiku-5-5', 'Vorgabe Haiku 5.5');
h.ende('t_ricardo_0712');

/* 07.12.2026 (2): echtes Auktionsende beim «Gelistet». Vorschlag mindestens 72 Stunden voraus (am Mittwoch nicht der Donnerstag am nächsten Tag). */
S = sandbox();
const v = S.c('auktionsende_()');
ok(v && v.ms - Date.now() >= 72 * 3600000, 'Vorschlag mindestens 72 Stunden voraus [' + v.text + ']');
S.listing(Object.assign({ 'PG-ID': 'PG-400', 'Status': 'Bereit' }, KOMPLETT));
const e8 = new Date(Date.now() + 8 * 86400000 - 3600000), isoE = e8.getFullYear() + '-' + p(e8.getMonth() + 1) + '-' + p(e8.getDate()) + 'T' + p(e8.getHours()) + ':' + p(e8.getMinutes());
S.c("markiereGelistet('PG-400', 'https://www.ricardo.ch/de/a/toaster-1234567890/', '', false, '" + isoE + "')");
ok(S.zeile('PG-400')['Status'] === 'Gelistet' && Number(S.zeile('PG-400')['Laufzeit Tage']) === 8, 'Laufzeit aus dem echten Ende: 8 Tage [' + S.zeile('PG-400')['Laufzeit Tage'] + ']');
S.listing(Object.assign({ 'PG-ID': 'PG-401', 'Status': 'Bereit' }, KOMPLETT));
wirft(() => S.c("markiereGelistet('PG-401', 'https://www.ricardo.ch/de/a/toaster-1234567891/', '', false, '2020-01-01T19:00')"), /Vergangenheit/, 'Ende in der Vergangenheit abgelehnt');
wirft(() => S.c("markiereGelistet('PG-401', 'https://www.ricardo.ch/de/a/toaster-1234567891/', '', false, 'morgen')"), /nicht lesbar/, 'unlesbares Ende abgelehnt');

/* R6: Storno-Mail ohne offene Retoure: Hinweis im Posteingang, Packen und Versenden gesperrt, Storno im Tool erledigt den Hinweis */
S = sandbox();
S.listing(Object.assign({ 'PG-ID': 'PG-500', 'Status': 'Verkauft', 'Verkauf-Nr': '7001' }, KOMPLETT));
S.verkauf({ 'Verkauf-Nr': '7001', 'Artikel-Nr': '1234567800', 'PG-ID': 'PG-500', 'Titel': 'Toaster', 'Status': 'Zu packen', 'Verkauft am': new Date(Date.now() - 86400000), 'Preis CHF': 50 });
ok(S.c("stornoAusMail_({ verkauf: '7001', artikel: '1234567800', referenz: 'PG-500', grund: 'Käufer will nicht mehr', datum: new Date() })") === true, 'Storno-Mail ohne Retoure verarbeitet');
const hw = S.pe('S-7001');
ok(hw['Art'] === 'Hinweis' && hw['Status'] === 'Offen' && /unbezahlten Verkauf/.test(hw['Text']) && /Käufer will nicht mehr/.test(hw['Text']), 'Hinweis im Posteingang mit Handlung [' + hw['Text'] + ']');
ok(S.c("stornoAusMail_({ verkauf: '7001', artikel: '1234567800', referenz: 'PG-500', datum: new Date() })") === true && S.PE.d.filter(r => r[0] === 'S-7001').length === 1, 'zweite Mail: kein doppelter Hinweis');
wirft(() => S.c("setzeVerkauf('7001', 'gepackt')"), /Nicht versenden/, 'Packen gesperrt');
S.neu(); S.c("verkaufStornieren('7001')");
ok(S.pe('S-7001')['Status'] === 'Automatisch erledigt' && S.vz('7001')['Status'] === 'Storniert', 'Storno im Tool erledigt den Hinweis');

/* R9: Scan beim Packen und Versenden */
S = sandbox();
S.listing(Object.assign({ 'PG-ID': 'PG-600', 'Status': 'Verkauft', 'Verkauf-Nr': '7100' }, KOMPLETT));
S.verkauf({ 'Verkauf-Nr': '7100', 'Artikel-Nr': '1234567801', 'PG-ID': 'PG-600', 'Titel': 'Toaster', 'Status': 'Zu packen', 'Verkauft am': new Date(), 'Preis CHF': 50, 'Bezahlt am': new Date(), 'Sendungsnummer': '99.00.123456.78901234' });
wirft(() => S.c("setzeVerkauf('7100', 'gepackt', 'PG-601')"), /Falsches Stück/, 'falsche PG-ID: nicht packen');
S.neu(); S.c("setzeVerkauf('7100', 'gepackt', 'pg 600')"); ok(S.vz('7100')['Status'] === 'Bereit zum Versand', 'richtige PG-ID (Schreibweise egal): gepackt');
S.neu(); wirft(() => S.c("setzeVerkauf('7100', 'versendet', '990012345678901235')"), /Falsches Stück/, 'falsche Sendungsnummer: nicht versenden');
S.neu(); S.c("setzeVerkauf('7100', 'versendet', '-')"); ok(S.vz('7100')['Status'] === 'Bezahlt und versendet' && S.log(/ohne Scan/), 'ohne Scan: geht, steht im Log');

/* U3: Zustands-Mail (im TEST nichts gesendet) */
S = sandbox();
S.listing(Object.assign({ 'PG-ID': 'PG-700', 'Status': 'Bereit', 'Angelegt am': new Date(Date.now() - 5 * 86400000) }, KOMPLETT));
let zm; try { zm = S.c('zustandsMail()'); } catch (e) { zm = 'FEHLER ' + e.message; }
ok(/Rückstau: 1 Stücke/.test(zm) && /Posteingang offen/.test(zm) && /Fehler im Log/.test(zm), 'Zustands-Mail mit Kennzahlen [' + String(zm).slice(0, 300) + ']');
