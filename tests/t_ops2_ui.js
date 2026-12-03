/* Ops Tool 2.0.0, durchgehend: echte Oberflächen (apps/ops/Index.html, apps/ops-team/Index.html) gegen den echten Server-Code (Code.gs)
   in der Schein-Umgebung. Kernteam richtet ein, Ops Team meldet sich an und erfasst, Kernteam sieht es. Erfundene Daten.
   Lauf: python3 tools/ops_bauen.py && TZ=Europe/Zurich node tests/t_ops2_ui.js */
process.env.TZ = 'Europe/Zurich';
const fs = require('fs'), assert = require('assert'), { chromium } = require('playwright');
const { welt } = require('./ops2_welt.js');
let n = 0; const ok = (b, m) => { if (!b) console.log('FAIL ' + m); assert.ok(b, m); n++; };
const p2 = (x) => (x < 10 ? '0' : '') + x, iso = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const HEUTE = iso(new Date());
const BRUECKE = `window.google = { script: { run: (function () { function kette(ok, nein) { return new Proxy({}, { get: function (_, k) {
  if (k === 'withSuccessHandler') return function (f) { return kette(f, nein); };
  if (k === 'withFailureHandler') return function (f) { return kette(ok, f); };
  return function () { var a = [].slice.call(arguments); window.__srv(String(k), JSON.stringify(a)).then(function (r) { r = JSON.parse(r); if (r.fehler) { if (nein) nein(new Error(r.fehler)); } else if (ok) ok(r.wert); }); }; } }); } return kette(null, null); })() } };`;

(async () => {
  const K = welt(false, null, HEUTE), T = welt(true, K.g, HEUTE);
  K.c.einrichten();
  const b = await chromium.launch();
  async function seite(datei, w, breite) {
    const ctx = await b.newContext({ viewport: { width: breite, height: 900 } });
    await ctx.exposeFunction('__srv', (fn, args) => { try { return JSON.stringify({ wert: w.c[fn].apply(null, JSON.parse(args)) }); } catch (e) { return JSON.stringify({ fehler: e.message }); } });
    await ctx.addInitScript(BRUECKE);
    const html = fs.readFileSync(__dirname + '/../apps/' + datei, 'utf8');
    await ctx.route('http://ops.test/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    const pg = await ctx.newPage(); pg.fehler = []; pg.on('pageerror', (e) => pg.fehler.push(String(e)));
    await pg.goto('http://ops.test/'); return pg;
  }
  const ruhig = (pg) => pg.waitForFunction('GELADEN && !LAEUFT && !WARTET && !offenes()');
  const db = () => K.c.laden().S;

  /* ----- Kernteam: leere Datenbank, alles über das Tool anlegen ----- */
  const k = await seite('ops/Index.html', K, 1280);
  await k.waitForSelector('table.plan');
  ok((await k.locator('th.gross2').count()) === 3 && !(await k.innerText('body')).includes('MOCKUP'), 'Kernteam startet mit leerer Datenbank: drei Standorte, kein Mockup-Hinweis');
  await k.click('[data-v="set"]'); await k.click('summary >> text=Personen');
  for (const [i, name] of ['Anna', 'Ben'].entries()) {
    await k.click('[data-a="setNeu"][data-k="personen"]'); await k.fill('#e-personen-' + i + '-name', name); await k.press('#e-personen-' + i + '-name', 'Tab');
    await k.fill('#e-personen-' + i + '-pin', '47' + i + '1'); await k.press('#e-personen-' + i + '-pin', 'Tab');
  }
  await ruhig(k);
  ok(db().personen.map((p) => p.name + ':' + p.pin + ':' + p.typ + ':' + p.satz).join(' ') === 'Anna:4701:pool:28.8 Ben:4711:pool:28.8', 'Personen stehen in der Datenbank (Stundenlohn als Standard)');
  await k.click('summary >> text=Standardwoche'); await k.click('[data-a="std"][data-o="ga"][data-i="' + Math.min(4, (new Date().getDay() + 6) % 7) + '"]');
  await k.check('#dlgBox input[data-n="Anna"]'); await k.click('[data-a="stdOk"]'); await ruhig(k);
  const wt = (new Date().getDay() + 6) % 7, werktag = wt < 5;
  ok(JSON.stringify(db().std.ga[Math.min(4, wt)]) === '["Anna"]', 'Standardwoche gespeichert');
  await k.click('summary >> text=Infos, Links, Kontakt'); await k.click('[data-a="setNeu"][data-k="infos"]'); await k.fill('#e-infos-0-titel', 'WLAN'); await k.press('#e-infos-0-titel', 'Tab'); await k.fill('#e-infos-0-inhalt', 'Netz Beispiel'); await k.press('#e-infos-0-inhalt', 'Tab');
  await k.click('[data-v="woche"]'); await k.click('[data-a="setNeu"][data-k="news"]'); await k.fill('#e-news-0-text', 'Tor immer schliessen'); await k.press('#e-news-0-text', 'Tab'); await ruhig(k);
  ok(db().news[0].text === 'Tor immer schliessen' && db().infos[0].inhalt === 'Netz Beispiel', 'Neue Info und Info gespeichert');
  await k.setInputFiles('.ni input[type=file]', { name: 'bild.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
  await k.waitForSelector('.ni .fo'); await ruhig(k);
  ok(/^drive:f\d+$/.test(db().news[0].fotos[0]) && (await k.evaluate('S.news[0].fotos[0]')).startsWith('drive:'), 'Foto liegt im Drive, Tool kennt den Verweis');
  await k.click('.ni .fo [data-a="foto"]'); await k.waitForSelector('#dlgBox img'); ok((await k.getAttribute('#dlgBox img', 'src')).startsWith('data:image/'), 'Foto wird vom Server geladen und gezeigt'); await k.click('#dlgBox [data-a="zu"]');
  if (werktag) {
    await k.click('button.pf[data-n="Anna"][data-d="' + HEUTE + '"]'); await k.fill('#pT', 'Paletten richten'); await k.press('#pT', 'Enter'); await k.click('#dlgBox [data-a="zu"]'); await ruhig(k);
    ok(db().todos.some((t) => t.text === 'Paletten richten' && t.person === 'Anna' && t.d === HEUTE), 'Aufgabe für Anna heute gespeichert');
  }

  /* ----- Ops Team: Anmeldung, Aufgaben, Stunden, Abwesenheit ----- */
  for (const breite of [390, 1280]) {
    const t = await seite('ops-team/Index.html', T, breite);
    await t.waitForSelector('[data-a="ich"][data-v="Anna"]');
    ok((await t.locator('[data-a="ich"]').count()) === 2, 'Team ' + breite + ': Namensliste vom Server');
    await t.click('[data-a="ich"][data-v="Anna"]'); await t.fill('#pinF', '0000'); await t.click('[data-a="pinOk"]'); await t.waitForFunction("!document.getElementById('dF').hidden");
    ok(/stimmt nicht/.test(await t.innerText('#dF')), 'Team ' + breite + ': falscher PIN wird vom Server abgelehnt');
    await t.fill('#pinF', '4701'); await t.click('[data-a="pinOk"]'); await t.waitForSelector('[data-v="heute"]');
    ok((await t.evaluate('NAME')) === 'Anna' && !/4701|4711|28\.8/.test(await t.evaluate('JSON.stringify(S)')), 'Team ' + breite + ': angemeldet, keine PINs oder Löhne im Browser');
    ok((await t.innerText('.card.neu')).includes('Tor immer schliessen'), 'Team ' + breite + ': neue Info sichtbar');
    if (werktag) ok((await t.innerText('.card.schicht')).includes('Paletten richten') && (await t.innerText('.card.schicht')).includes('Galaxus'), 'Team ' + breite + ': Schicht und Aufgabe von heute');
    if (breite === 390) {
      if (werktag) { await t.locator('.schicht input[type=checkbox]').first().check(); await ruhig(t); ok(Object.keys(db().erledigt).some((x) => x.endsWith('|' + HEUTE)), 'Haken landet in der Datenbank'); }
      await t.fill('#mT', 'Handschuhe mitnehmen'); await t.click('[data-a="meinNeu"]'); await ruhig(t);
      ok(db().todos.some((x) => x.own && x.person === 'Anna' && x.text === 'Handschuhe mitnehmen'), 'eigene Aufgabe gespeichert');
      await t.click('[data-v="zeit"]'); await t.fill('#zV', '08:00'); await t.fill('#zB', '16:30'); await t.fill('#zP', '30'); await t.click('[data-a="zeitNeu"]'); await ruhig(t);
      ok(db().stunden.length === 1 && db().stunden[0].p === 'Anna' && db().stunden[0].d === HEUTE && db().stunden[0].bis === '16:30', 'Stunden von heute gespeichert');
      ok(K.g.tabs['STUNDEN ' + HEUTE.slice(0, 7)].rows.some((z) => z[0] === 'Anna' && z[6] === '8.00'), 'Monats-Tab im Sheet nachgeführt');
      await t.click('[data-v="wunsch"]'); const morgen = iso(new Date(Date.now() + 14 * 864e5)); await t.selectOption('#wArt', 'Ferien'); await t.fill('#wVon', morgen); await t.click('[data-a="wSenden"]'); await ruhig(t);
      ok(db().wuensche.length === 1 && db().wuensche[0].status === 'Offen' && db().wuensche[0].p === 'Anna', 'Abwesenheit angefragt');
      await t.reload(); await t.waitForSelector('[data-v="heute"]'); ok((await t.evaluate('NAME')) === 'Anna', 'nach Neuladen ohne PIN wieder drin');
      await t.click('[data-v="infos"]'); ok((await t.innerText('#main')).includes('Netz Beispiel'), 'Infos sichtbar');
      await t.click('[data-v="heute"]'); await t.click('.card.neu [data-a="foto"]'); await t.waitForSelector('#dlgBox img'); ok(true, 'Team sieht das Foto'); await t.click('#dlgBox [data-a="zu"]');
    }
    for (const tab of ['heute', 'kal', 'zeit', 'wunsch', 'rules', 'infos']) { await t.click('[data-v="' + tab + '"]'); ok((await t.evaluate('document.documentElement.scrollWidth')) <= breite, 'Team ' + breite + ' Reiter ' + tab + ': kein Querscrollen'); }
    ok(!t.fehler.length, 'Team ' + breite + ': keine Skriptfehler ' + t.fehler.join(' | '));
  }

  /* ----- Kernteam sieht die Eingaben des Teams und entscheidet ----- */
  await k.evaluate("window.dispatchEvent(new Event('focus'))"); await k.waitForFunction('S.stunden.length === 1');
  await k.click('[data-v="zeitk"]');
  ok((await k.innerText('details.std[data-zp="Anna"] summary')).includes('8.00 h') && (await k.innerText('#kTot')) === 'CHF 230.40', 'Kernteam: Stunden und Lohnkosten (8.00 h × 28.80)');
  await k.click('[data-v="wunsch"]'); await k.click('[data-a="wJa"]'); await ruhig(k);
  ok(db().wuensche[0].status === 'Angenommen' && db().abw.length === 1 && db().abw[0].grund === 'Ferien', 'Anfrage angenommen, Abwesenheit eingetragen');

  /* ----- Gleichzeitiges Arbeiten: zweites Kernteam-Fenster mit altem Stand ----- */
  const k2 = await seite('ops/Index.html', K, 1280); await k2.waitForSelector('table.plan');
  await k.click('[data-v="park"]'); await k.fill('#kT', 'Regal beschriften'); await k.press('#kT', 'Enter'); await ruhig(k);
  await k2.click('[data-v="park"]'); await k2.fill('#kT', 'Akku ersetzen'); await k2.press('#kT', 'Enter'); await k2.waitForFunction("!document.getElementById('toast').hidden");
  ok(/gleichzeitig/.test(await k2.innerText('#toast')) && (await k2.innerText('#main')).includes('Regal beschriften') && !db().todos.some((x) => x.text === 'Akku ersetzen'), 'veralteter Stand überschreibt nichts: Hinweis und frische Daten');
  await k2.fill('#kT', 'Akku ersetzen'); await k2.press('#kT', 'Enter'); await ruhig(k2);
  ok(db().todos.filter((x) => !x.own && !x.d).map((x) => x.text).sort().join('|') === 'Akku ersetzen|Regal beschriften', 'zweiter Versuch mit frischem Stand klappt');
  for (const tab of ['woche', 'park', 'zeitk', 'wunsch', 'set']) await k.click('[data-v="' + tab + '"]');
  ok(!k.fehler.length && !k2.fehler.length, 'Kernteam: keine Skriptfehler ' + k.fehler.concat(k2.fehler).join(' | '));
  await b.close();
  console.log('t_ops2_ui: ' + n + ' Prüfungen ok');
})().catch((e) => { console.error(e); process.exit(1); });
