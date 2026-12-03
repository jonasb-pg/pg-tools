/**
 * OPS TOOL 2 (Server) – Planung, Tasks, Stunden, Abwesenheiten für Operations. Auftrag Jonas B. 03.12.2026.
 *
 * Neu gebaut nach den Mockups (docs/ops/ops-tool-mockup.html). Eigene Datenbank: das Sheet «OPS TOOL DB», getrennt vom alten Sheet
 * «OPS PLANUNG». Die ID der Datenbank steht in den Script-Eigenschaften (DB_ID), nicht im Code. Zugangsdaten stehen nie im Code.
 *
 * Dasselbe Script läuft in zwei Projekten:
 *  - «Ops Tool» (Kernteam, nur Pretty-Good-Konten): liest und schreibt alles.
 *  - «Ops Team» (öffentlicher Link, Datei Modus.gs mit `const OEFFENTLICH = true;`): Anmeldung mit Name und PIN. Jede Person liest nur,
 *    was sie braucht (keine Löhne, keine PINs, keine fremden Stunden), und schreibt nur Eigenes (Stunden, Abwesenheits-Anfragen,
 *    eigene Aufgaben, Haken). Alle Prüfungen laufen auf dem Server.
 *
 * Datenmodell: pro Sammlung ein Tab, eine Zeile pro Eintrag, alles als Text (damit Sheets keine Daten umformt). Das Kernteam-Tool
 * schickt geänderte Sammlungen ganz; der Server prüft pro Sammlung eine Versionsnummer und lehnt ab, wenn inzwischen jemand anderes
 * geschrieben hat (dann lädt das Tool neu). Jeder Schreibvorgang läuft unter einer Sperre (LockService).
 */
const VERSION = '2.0.0';
/* Erst beim Aufruf prüfen, nicht beim Laden: Modus.gs wird nach Code.gs geladen, die Konstante gibt es beim Laden dieser Datei noch nicht. */
function oeff_() { return typeof OEFFENTLICH !== 'undefined' && OEFFENTLICH === true; }
const TZ = 'Europe/Zurich';
const DOMAIN = '@pretty-good.ch';
const MAX_OFFEN = 10;            // offene Anfragen pro Person
const PIN_VERSUCHE = 5;          // danach 15 Minuten Sperre
const TOKEN_TAGE = 180;

/* Spaltentypen: s = Text, n = Zahl, b = Ja/Nein, l = Liste (eine Zeile pro Wert in der Zelle) */
const T = {
  personen: { tab: 'PERSONEN', cols: ['name:s', 'aktiv:b', 'typ:s', 'pin:s', 'satz:n', 'fixlohn:n', 'pensum:n', 'ferien:n', 'ab:s', 'vertrag:s', 'lohn:s'] },
  orte: { tab: 'STANDORTE', cols: ['id:s', 'name:s'] },
  schichten: { tab: 'SCHICHTEN', cols: ['id:s', 'name:s', 'ort:s', 'soll:n'] },
  abw: { tab: 'ABWESENHEITEN', cols: ['id:n', 'p:s', 'von:s', 'bis:s', 'grund:s', 'halb:b'] },
  todos: { tab: 'TASKS', cols: ['id:n', 'text:s', 'ort:s', 'person:s', 'art:s', 'wt:n', 'd:s', 'bis:s', 'sp:b', 'own:b', 'aus:b'] },
  wuensche: { tab: 'ANFRAGEN', cols: ['id:n', 'p:s', 'art:s', 'von:s', 'bis:s', 'bem:s', 'status:s'] },
  news: { tab: 'NEUE INFOS', cols: ['id:n', 'text:s', 'link:s', 'fotos:l'] },
  infos: { tab: 'INFOS', cols: ['titel:s', 'inhalt:s', 'verdeckt:b'] },
  links: { tab: 'LINKS', cols: ['titel:s', 'url:s'] },
  kontakt: { tab: 'KONTAKT', cols: ['titel:s', 'inhalt:s'] },
  rules: { tab: 'RULES', cols: ['g:s', 'was:s', 'regel:s'] },
  stunden: { tab: 'STUNDEN', cols: ['id:n', 'p:s', 'd:s', 'von:s', 'bis:s', 'pause:n', 's:s'] },
};
/* Sammlungen mit eigener Form */
const STD_TAB = 'STANDARDWOCHE', STD_COLS = ['schicht', 'tag', 'person'];            // S.std = { schichtId: [[namen] × 5] }
const PLAN_TAB = 'PLAN', PLAN_COLS = ['datum', 'ort', 'person', 'schicht', 'schicht2', 'halb'];   // S.plan = { 'datum|ort': [{ n, halb, s, s2 }] }
const MAPS = { zuteil: 'ZUTEILUNG', erledigt: 'ERLEDIGT', bezahlt: 'BEZAHLT' };      // S.x = { schlüssel: wert }
const EINST_TAB = 'EINSTELLUNGEN';                                                   // voll, mail
const LOG_TAB = 'LOG';
const ALLE = Object.keys(T).concat(['std', 'plan', 'zuteil', 'erledigt', 'bezahlt', 'voll', 'mail']);

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle(oeff_() ? 'Ops Team' : 'Ops Tool')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ---------- Datenbank ---------- */
function db_() {
  const id = PropertiesService.getScriptProperties().getProperty('DB_ID');
  if (!id) throw new Error('Die Datenbank ist noch nicht eingerichtet (Script-Eigenschaft DB_ID fehlt).');
  return SpreadsheetApp.openById(id);
}
function name_(c) { return c.split(':')[0]; }
function typ_(c) { return c.split(':')[1] || 's'; }
function tab_(ss, name, kopf) {
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); }
  if (sh.getLastRow() < 1) { sh.getRange(1, 1, 1, kopf.length).setNumberFormat('@').setValues([kopf]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function lies_(ss, name, kopf) {
  const sh = tab_(ss, name, kopf), n = sh.getLastRow() - 1;
  return n < 1 ? [] : sh.getRange(2, 1, n, kopf.length).getDisplayValues();
}
/* Ersetzt den ganzen Inhalt eines Tabs. Alles wird als Text geschrieben, damit Sheets «2026-12-03» oder «08:00» nicht umformt. */
function schreib_(ss, name, kopf, zeilen) {
  const sh = tab_(ss, name, kopf), alt = sh.getLastRow() - 1;
  if (alt > 0) sh.getRange(2, 1, alt, kopf.length).clearContent();
  if (zeilen.length) sh.getRange(2, 1, zeilen.length, kopf.length).setNumberFormat('@').setValues(zeilen.map((z) => z.map((w) => (w == null ? '' : String(w)))));
}
function ausZelle_(w, t) {
  if (t === 'n') return w === '' ? 0 : Number(w) || 0;
  if (t === 'b') return w === 'ja';
  if (t === 'l') return w === '' ? [] : String(w).split('\n');
  return String(w);
}
function inZelle_(w, t) {
  if (t === 'b') return w ? 'ja' : '';
  if (t === 'l') return (w || []).join('\n');
  if (t === 'n') return w == null || w === '' ? '' : Number(w) || 0;
  return w == null ? '' : String(w);
}
function liesSammlung_(ss, k) {
  const d = T[k], kopf = d.cols.map(name_);
  return lies_(ss, d.tab, kopf).filter((z) => z.some((w) => w !== '')).map((z) => { const o = {}; d.cols.forEach((c, i) => { o[name_(c)] = ausZelle_(z[i], typ_(c)); }); return o; });
}
function schreibSammlung_(ss, k, liste) {
  const d = T[k];
  schreib_(ss, d.tab, d.cols.map(name_), (liste || []).map((o) => d.cols.map((c) => inZelle_(o[name_(c)], typ_(c)))));
}
function liesMap_(ss, k) { const o = {}; lies_(ss, MAPS[k], ['key', 'wert']).forEach((z) => { if (z[0] !== '') o[z[0]] = k === 'bezahlt' ? true : z[1]; }); return o; }
function schreibMap_(ss, k, o) { schreib_(ss, MAPS[k], ['key', 'wert'], Object.keys(o || {}).filter((x) => o[x]).map((x) => [x, o[x] === true ? 'ja' : o[x]])); }
function liesStd_(ss) {
  const o = {};
  lies_(ss, STD_TAB, STD_COLS).forEach((z) => { if (!z[0]) return; o[z[0]] = o[z[0]] || [[], [], [], [], []]; const t = Number(z[1]); if (z[2] && t >= 0 && t < 5) o[z[0]][t].push(z[2]); });
  return o;
}
function schreibStd_(ss, o) {
  const z = [];
  Object.keys(o || {}).forEach((s) => { let leer = true; (o[s] || []).forEach((l, t) => (l || []).forEach((n) => { z.push([s, t, n]); leer = false; })); if (leer) z.push([s, '', '']); });
  schreib_(ss, STD_TAB, STD_COLS, z);
}
function liesPlan_(ss) {
  const o = {};
  lies_(ss, PLAN_TAB, PLAN_COLS).forEach((z) => { if (!z[0]) return; const k = z[0] + '|' + z[1]; o[k] = o[k] || []; if (z[2]) o[k].push({ n: z[2], halb: z[5] === 'ja', s: z[3] || 'div', s2: z[4] || '' }); });
  return o;
}
/* Ein geänderter Tag ohne Personen bleibt als Zeile ohne Person stehen (sonst gälte wieder die Standardwoche). */
function schreibPlan_(ss, o) {
  const z = [];
  Object.keys(o || {}).forEach((k) => { const p = k.split('|'), l = o[k] || []; if (!l.length) z.push([p[0], p[1], '', '', '', '']); l.forEach((x) => z.push([p[0], p[1], x.n, x.s || 'div', x.s2 || '', x.halb ? 'ja' : ''])); });
  schreib_(ss, PLAN_TAB, PLAN_COLS, z);
}
function liesEinst_(ss) { const o = {}; lies_(ss, EINST_TAB, ['key', 'wert']).forEach((z) => { o[z[0]] = z[1]; }); return o; }
function schreibEinst_(ss, k, w) { const o = liesEinst_(ss); o[k] = w; schreib_(ss, EINST_TAB, ['key', 'wert'], Object.keys(o).filter(String).map((x) => [x, o[x]])); }
function liesEins_(ss, k) {
  if (T[k]) return liesSammlung_(ss, k);
  if (MAPS[k]) return liesMap_(ss, k);
  if (k === 'std') return liesStd_(ss);
  if (k === 'plan') return liesPlan_(ss);
  const e = liesEinst_(ss);
  return k === 'voll' ? Number(e.voll) || 41 : e.mail || '';
}
function schreibEins_(ss, k, w) {
  if (T[k]) return schreibSammlung_(ss, k, w);
  if (MAPS[k]) return schreibMap_(ss, k, w);
  if (k === 'std') return schreibStd_(ss, w);
  if (k === 'plan') return schreibPlan_(ss, w);
  schreibEinst_(ss, k, k === 'voll' ? Number(w) || 41 : String(w || '').trim());
}
function alles_(ss) { const S = {}; ALLE.forEach((k) => { S[k] = liesEins_(ss, k); }); return S; }

/* ---------- Versionen und Sperre ---------- */
function versionen_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('VERSIONEN') || '{}'); } catch (e) { return {}; } }
function hoch_(v, keys) { keys.forEach((k) => { v[k] = (v[k] || 0) + 1; }); PropertiesService.getScriptProperties().setProperty('VERSIONEN', JSON.stringify(v)); return v; }
function gesperrt_(fn) { const l = LockService.getScriptLock(); l.waitLock(20000); try { return fn(); } finally { l.releaseLock(); } }
function log_(ss, wer, aktion, details) { try { tab_(ss, LOG_TAB, ['Zeit', 'Wer', 'Aktion', 'Details']).appendRow([Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'), wer, aktion, String(details || '').slice(0, 500)]); } catch (e) { /* Log darf nie blockieren */ } }
function heute_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

/* ---------- Kernteam ---------- */
function kern_() {
  if (oeff_()) throw new Error('Kein Zugriff.');
  const m = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (!m.endsWith(DOMAIN)) throw new Error('Kein Zugriff: nur für Pretty-Good-Konten.');     // auch ohne erkannte Adresse kein Zugriff
  return m;
}
function start() { return { version: VERSION, oeff: oeff_(), heute: heute_() }; }
function laden() { kern_(); const ss = db_(); return { S: alles_(ss), v: versionen_() }; }
/* aend = { sammlung: neuer Inhalt }, basis = Versionen, auf denen die Änderung beruht */
function speichern(aend, basis) {
  const wer = kern_(), keys = Object.keys(aend || {});
  keys.forEach((k) => { if (ALLE.indexOf(k) < 0) throw new Error('Unbekannte Sammlung: ' + k); });
  return gesperrt_(() => {
    const ss = db_(), v = versionen_();
    if (keys.some((k) => (v[k] || 0) !== ((basis || {})[k] || 0))) return { konflikt: true, S: alles_(ss), v: v };
    const out = {};
    if (aend.news) { aend.news = fotosAblegen_(aend.news); out.news = aend.news; }
    const altStd = aend.stunden ? liesSammlung_(ss, 'stunden') : null;
    keys.forEach((k) => schreibEins_(ss, k, aend[k]));
    if (aend.stunden) monate_(ss, altStd.concat(aend.stunden), aend.stunden);
    out.v = hoch_(v, keys); out.ok = true;
    log_(ss, wer, 'speichern', keys.join(', '));
    return out;
  });
}

/* ---------- Stunden: ein Tab pro Monat im gleichen Sheet, zum Nachschauen (wird bei jeder Änderung neu geschrieben) ---------- */
function dauer_(e) { const a = String(e.von).split(':'), b = String(e.bis).split(':'); return Math.max(0, (Number(b[0]) * 60 + Number(b[1]) - Number(a[0]) * 60 - Number(a[1]) - (Number(e.pause) || 0)) / 60); }
function monate_(ss, betroffen, alle) {
  const mon = {}; betroffen.forEach((e) => { if (e.d) mon[String(e.d).slice(0, 7)] = 1; });
  const sch = {}; liesSammlung_(ss, 'schichten').forEach((c) => { sch[c.id] = c.name; });
  Object.keys(mon).forEach((m) => {
    const l = alle.filter((e) => String(e.d).slice(0, 7) === m).sort((a, b) => (a.p + a.d + a.von < b.p + b.d + b.von ? -1 : 1));
    const z = l.map((e) => [e.p, e.d, sch[e.s] || 'Divers', e.von, e.bis, Number(e.pause) || 0, dauer_(e).toFixed(2)]);
    z.push(['TOTAL', '', '', '', '', '', l.reduce((a, e) => a + dauer_(e), 0).toFixed(2)]);
    schreib_(ss, 'STUNDEN ' + m, ['Person', 'Datum', 'Schicht', 'Von', 'Bis', 'Pause (Min.)', 'Stunden'], z);
  });
}

/* ---------- Fotos zu «Neue Infos»: im Drive-Ordner ablegen, in der Datenbank steht nur «drive:<ID>» ---------- */
function fotoOrdner_() {
  const p = PropertiesService.getScriptProperties(); let id = p.getProperty('FOTO_ORDNER');
  if (!id) { id = DriveApp.createFolder('OPS TOOL Fotos').getId(); p.setProperty('FOTO_ORDNER', id); }
  return DriveApp.getFolderById(id);
}
function fotosAblegen_(news) {
  return news.map((x) => { x.fotos = (x.fotos || []).map((f) => {
    const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(String(f));
    if (!m) return String(f).indexOf('drive:') === 0 ? f : '';
    return 'drive:' + fotoOrdner_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'info-' + x.id + '-' + Date.now() + '.jpg')).getId();
  }).filter(String); return x; });
}
function fotoLesen_(ss, id) {
  id = String(id).replace(/^drive:/, '');
  if (!liesSammlung_(ss, 'news').some((x) => (x.fotos || []).indexOf('drive:' + id) >= 0)) throw new Error('Bild nicht gefunden.');
  const b = DriveApp.getFileById(id).getBlob();
  return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes());
}
function foto(id) { kern_(); return fotoLesen_(db_(), id); }

/* ---------- Ops Team: Anmeldung mit Name und PIN ---------- */
function teamStart() { const ss = db_(); return { version: VERSION, namen: liesSammlung_(ss, 'personen').filter((p) => p.aktiv).map((p) => p.name) }; }
function teamLogin(name, pin) {
  name = String(name || ''); pin = String(pin || '').trim();
  const c = CacheService.getScriptCache(), ck = 'pin_' + name, n = Number(c.get(ck)) || 0;
  if (n >= PIN_VERSUCHE) throw new Error('Zu viele Versuche. Bitte in 15 Minuten nochmals probieren.');
  const p = liesSammlung_(db_(), 'personen').filter((x) => x.aktiv && x.name === name)[0];
  if (!p || !p.pin || p.pin !== pin) { c.put(ck, String(n + 1), 900); throw new Error('Der PIN stimmt nicht.'); }
  c.remove(ck);
  const tok = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('TOK_' + tok, name + '|' + (Date.now() + TOKEN_TAGE * 864e5));
  return { token: tok };
}
function wer_(ss, tok) {
  const w = String(PropertiesService.getScriptProperties().getProperty('TOK_' + String(tok || '')) || '').split('|');
  if (!w[0] || Number(w[1]) < Date.now()) throw new Error('Bitte neu anmelden.');
  const p = liesSammlung_(ss, 'personen').filter((x) => x.aktiv && x.name === w[0])[0];
  if (!p) throw new Error('Bitte neu anmelden.');
  return p;
}
/* Was eine Person im Ops Team sieht: keine Löhne, keine PINs, nur eigene Stunden, Anfragen, Dokument-Links und eigene Aufgaben. */
function teamSicht_(ss, ich) {
  const S = alles_(ss), n = ich.name;
  S.personen = S.personen.filter((p) => p.aktiv).map((p) => (p.name === n
    ? { name: p.name, aktiv: true, typ: p.typ, pensum: p.pensum, ferien: p.ferien, ab: p.ab, vertrag: p.vertrag, lohn: p.lohn }
    : { name: p.name, aktiv: true, typ: 'pool', vertrag: '', lohn: '' }));
  S.stunden = S.stunden.filter((e) => e.p === n);
  S.wuensche = S.wuensche.filter((w) => w.p === n);
  S.abw = S.abw.map((a) => (a.p === n ? a : { id: a.id, p: a.p, von: a.von, bis: a.bis, grund: 'Abwesend', halb: a.halb }));
  S.todos = S.todos.filter((t) => !t.own || t.person === n);
  const erl = {}; Object.keys(S.erledigt).forEach((k) => { if (k.indexOf('n|') !== 0 || k.split('|')[2] === n) erl[k] = S.erledigt[k]; }); S.erledigt = erl;
  S.mail = ''; S.ich = n;
  return S;
}
function teamLaden(tok) { const ss = db_(); return { S: teamSicht_(ss, wer_(ss, tok)) }; }
function zeitOk_(e, heute) { return /^\d{4}-\d{2}-\d{2}$/.test(e.d) && e.d <= heute && /^\d{2}:\d{2}$/.test(e.von) && /^\d{2}:\d{2}$/.test(e.bis) && e.von < e.bis && dauer_(e) > 0; }
/* e = { stunden, wuensche, todos, erlNeu: { schlüssel: datum }, erlWeg: [schlüssel] } – jeweils nur Eigenes. Der Server übernimmt nichts ungeprüft. */
function teamSpeichern(tok, e) {
  e = e || {};
  return gesperrt_(() => {
    const ss = db_(), ich = wer_(ss, tok), n = ich.name, heute = heute_(), v = versionen_(), geaendert = [];
    const bezahlt = liesMap_(ss, 'bezahlt'), schichten = liesSammlung_(ss, 'schichten').map((c) => c.id);
    if (e.stunden) {
      const alt = liesSammlung_(ss, 'stunden'), fest = alt.filter((x) => x.p !== n || bezahlt[x.d.slice(0, 7)]), neu = [];
      e.stunden.forEach((x) => {
        const z = { id: Number(x.id) || 0, p: n, d: String(x.d || ''), von: String(x.von || ''), bis: String(x.bis || ''), pause: Math.max(0, Number(x.pause) || 0), s: schichten.indexOf(x.s) >= 0 ? x.s : 'div' };
        if (!z.id || bezahlt[z.d.slice(0, 7)] || !zeitOk_(z, heute)) return;
        if (neu.some((y) => y.d === z.d && y.von < z.bis && y.bis > z.von) || fest.some((y) => y.id === z.id)) return;
        neu.push(z);
      });
      const alle = fest.concat(neu); schreibSammlung_(ss, 'stunden', alle); monate_(ss, alt.concat(alle), alle); geaendert.push('stunden');
    }
    if (e.wuensche) {
      const alt = liesSammlung_(ss, 'wuensche'), bleibt = alt.filter((w) => w.p !== n || w.status !== 'Offen'), bekannt = {}; alt.forEach((w) => { bekannt[w.id] = 1; });
      const neu = e.wuensche.filter((w) => w.status === 'Offen' && /^\d{4}-\d{2}-\d{2}$/.test(String(w.von || ''))).slice(0, MAX_OFFEN).map((w) => ({ id: Number(w.id) || 0, p: n, art: w.art === 'Ferien' ? 'Ferien' : 'Frei', von: w.von, bis: /^\d{4}-\d{2}-\d{2}$/.test(String(w.bis || '')) && w.bis >= w.von ? w.bis : w.von, bem: String(w.bem || '').slice(0, 120), status: 'Offen' })).filter((w) => w.id && !bleibt.some((y) => y.id === w.id));
      schreibSammlung_(ss, 'wuensche', bleibt.concat(neu)); geaendert.push('wuensche');
      const frisch = neu.filter((w) => !bekannt[w.id]), mail = liesEinst_(ss).mail;
      if (frisch.length && mail) { try { MailApp.sendEmail(mail, 'Ops Tool: neue Abwesenheit von ' + n, frisch.map((w) => n + ' · ' + w.art + ' · ' + w.von + (w.bis !== w.von ? ' bis ' + w.bis : '') + (w.bem ? ' · ' + w.bem : '')).join('\n') + '\n\nEntscheiden im Ops Tool unter «Abwesenheit».'); } catch (err) { log_(ss, n, 'mail fehlgeschlagen', err.message); } }
    }
    if (e.todos) {
      const alt = liesSammlung_(ss, 'todos'), bleibt = alt.filter((t) => !(t.own && t.person === n));
      const neu = e.todos.slice(0, 50).map((t) => ({ id: Number(t.id) || 0, text: String(t.text || '').trim().slice(0, 80), ort: '', person: n, art: 'einmal', wt: 0, d: '', bis: '', sp: false, own: true, aus: false })).filter((t) => t.id && t.text && !bleibt.some((y) => y.id === t.id));
      schreibSammlung_(ss, 'todos', bleibt.concat(neu)); geaendert.push('todos');
    }
    if (e.erlNeu || e.erlWeg) {
      const erl = liesMap_(ss, 'erledigt'), meins = (k) => { k = String(k); return k.indexOf('n|') === 0 ? k.split('|')[2] === n : /^(e\|)?\d+(\|\d{4}-\d{2}-\d{2})?$/.test(k); };
      Object.keys(e.erlNeu || {}).forEach((k) => { if (meins(k)) erl[k] = heute; });
      (e.erlWeg || []).forEach((k) => { if (meins(k)) delete erl[k]; });
      schreibMap_(ss, 'erledigt', erl); geaendert.push('erledigt');
    }
    if (geaendert.length) { hoch_(v, geaendert); log_(ss, n, 'team speichern', geaendert.join(', ')); }
    return { S: teamSicht_(ss, ich) };
  });
}
function teamFoto(tok, id) { const ss = db_(); wer_(ss, tok); return fotoLesen_(ss, id); }

/* ---------- Einrichten: einmal im Editor ausführen (Jonas). Legt die Datenbank an, wenn sie fehlt, und alle Tabs mit Kopfzeile. ---------- */
function einrichten() {
  if (oeff_()) throw new Error('Bitte im Projekt «Ops Tool» ausführen.');
  const p = PropertiesService.getScriptProperties(); let id = p.getProperty('DB_ID');
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('OPS TOOL DB');
  if (!id) { id = ss.getId(); p.setProperty('DB_ID', id); }
  Object.keys(T).forEach((k) => tab_(ss, T[k].tab, T[k].cols.map(name_)));
  tab_(ss, STD_TAB, STD_COLS); tab_(ss, PLAN_TAB, PLAN_COLS); Object.keys(MAPS).forEach((k) => tab_(ss, MAPS[k], ['key', 'wert'])); tab_(ss, EINST_TAB, ['key', 'wert']); tab_(ss, LOG_TAB, ['Zeit', 'Wer', 'Aktion', 'Details']);
  if (!liesSammlung_(ss, 'orte').length) schreibSammlung_(ss, 'orte', [{ id: 'hq', name: 'HQ' }, { id: 'al', name: 'Aussenlager' }, { id: 'lo', name: 'Logistik' }]);
  if (!liesSammlung_(ss, 'schichten').length) schreibSammlung_(ss, 'schichten', [['ga', 'Galaxus', 'al'], ['vx', 'vidaXL', 'al'], ['re', 'Reuse', 'al'], ['an', 'Analyse', 'hq'], ['ri', 'Ricardo', 'hq'], ['ko', 'Kommissionierung', 'hq'], ['be', 'Bern', 'lo'], ['ba', 'Basel', 'lo'], ['zh', 'Zürich', 'lo'], ['in', 'Intern', 'lo'], ['div', 'Divers', '']].map((x) => ({ id: x[0], name: x[1], ort: x[2], soll: 0 })));
  const e = liesEinst_(ss); if (!e.voll) schreibEinst_(ss, 'voll', 41);
  return 'Datenbank bereit: ' + ss.getUrl() + ' · DB_ID im Projekt «Ops Team» ebenfalls setzen: ' + id;
}
