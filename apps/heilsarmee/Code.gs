/**
 * HEILSARMEE TOOL (Server) – Pilot Filiale Bern (brocki.ch). Entscheide Jonas B. 29./30.10.2026.
 *
 * Ablauf: Lot eröffnen (BRO-1, BRO-2 …) → EAN, PG-ID oder Name eingeben → Stück aus dem Return Tool (zuerst Tab «Heilsarmee», dann alle
 *   aktiven Kanal-Tabs aus RETURN_TABS, ohne Archive; Jonas B. 06.11.2026)
 * → Neu oder Gebraucht wählen → Brockipreis wird vorgeschlagen (Rabatt auf den Neupreis: Neu 50%, Gebraucht 75%, d.h. Preis 50% bzw. 25% vom OVP/Neupreis, auf die nächste
 * Preisstufe gerundet), von Hand überschreibbar → Preis mit der Preis-Gun kleben → Übernehmen → nächstes Stück.
 * Lot abschliessen → Reporting-Tab «BRO-n» mit Kategorie PG und Kategorie Brocki (Kassenkategorie), OVP und Brockipreis, Summen.
 *
 * Kategorien werden erst beim Reporting bestimmt, nicht beim Inventarisieren (Jonas B. 30.10.2026): Regeln in Kategorien.gs,
 * danach KI (nur wenn der Script-Eigenschaft ANTHROPIC_API_KEY ein Schlüssel eingetragen ist), sonst «Prüfen».
 * Das Return Tool wird nur gelesen (Entscheid Jonas B. 30.10.2026). Das Verschieben ins «Archiv Heilsarmee» macht das Team selbst.
 * Preisstufen: 1.9, 2.9, 4.9, 6.9, 9.9, 14.9, 18.9, 24.9, 29.9, 39, 49, 59, dann 69, 79 … (Pilot-Excel, Tab PREISE GEBRAUCHT).
 */
const VERSION = '1.9.1';
const TZ = 'Europe/Zurich';

const CONFIG_DEFAULTS = [
  ['RETURN_TOOL_ID', '1FpHJNeWZENdhgP6MqAYyOOEe1FN0tIZWOkRiYItOz2E', 'Sheet-ID des Return Tools (wird nur gelesen)'],
  ['RETURN_TAB', 'Heilsarmee', 'Tab im Return Tool mit den Retouren für die Heilsarmee'],
  /* Jonas B. 06.11.2026: alle Tabs durchsuchen, nicht nur Heilsarmee. Archive nicht (verkauft/geliefert), Scanner nicht (ohne PG-ID). */
  ['RETURN_TABS', 'Heilsarmee, Stationär, Analyse, Online, Berner Brocki, Caritas, Spenden', 'Diese Tabs im Return Tool werden durchsucht (Komma getrennt; Heilsarmee-Treffer zuerst, keine Archive)'],
  /* Jonas B. 02.11.2026: Der Prozentsatz ist der Rabatt auf den Neupreis. Preis = Neupreis × (1 − Rabatt). */
  ['RABATT_NEU', 0.5, 'Neu: Rabatt auf den OVP (0.5 = 50% Rabatt, Preis = 50% vom OVP)'],
  ['RABATT_GEBRAUCHT', 0.75, 'Gebraucht: Rabatt auf den ungefähren Neupreis (0.75 = 75% Rabatt, Preis = 25% vom Neupreis)'],
  ['LOT_PREFIX', 'BRO-', 'Vorsilbe der Lot-ID'],
  /* 1.8.0 Jonas B. 07.12.2026: keine Palette eröffnen, die es schon gibt (auch nicht im Lager Scan) */
  ['LAGER_SCAN_ID', '1U_xNdL96lri5tHx1LzMYki1hY0kgTFJeVuDV89O9wW8', 'Sheet-ID des Lager Scan (wird nur gelesen): Paletten dort gelten als vergeben. «aus» = keine Prüfung'],
  /* 1.6.0 Adminbereich (Jonas B. 03.12.2026) */
  /* Jonas B. 03.12.2026: «Alle müssen Adminsachen machen können» → Standard «Alle». Mit Mail-Adressen lässt es sich später einschränken. */
  ['ADMINS', 'Alle', 'Wer den Adminbereich sieht: «Alle» oder Mail-Adressen, Komma getrennt (Lots eröffnen und abschliessen, Daten einlesen, Suche einstellen)'],
  ['SUCHE', 'Alles', 'Was die Suche findet: Alles, Nur Retouren oder Nur Reuse (wird im Adminbereich gesetzt)'],
  ['KI_MODELL', 'claude-haiku-5-5', 'KI-Modell für Kategorien, die die Regeln nicht erkennen (nur mit Schlüssel ANTHROPIC_API_KEY)'],
];
const STUFEN_BASIS = [1.9, 2.9, 4.9, 6.9, 9.9, 14.9, 18.9, 24.9, 29.9, 39, 49, 59];
const LOT_COLS = ['Lot', 'Eröffnet am', 'Eröffnet von', 'Status', 'Abgeschlossen am', 'Stücke', 'Summe OVP CHF', 'Summe Brockipreis CHF'];
const ST_COLS = ['Pos-ID', 'Lot', 'Erfasst am', 'Erfasst von', 'Quelle', 'PG-ID', 'EAN', 'Bezeichnung', 'Menge', 'Zustand',
  'OVP CHF', 'Rabatt', 'Vorschlag CHF', 'Brockipreis CHF', 'Preis von Hand', 'Lagerort RT', 'Bemerkung'];
/* 1.5.0 (Jonas B. 03.12.2026): eingelesene Kopien statt Suche in den Datenbanken. Tab «Reuse» = Export aus Bubble (von Hand eingelesen),
   Tab «Retouren» = Abbild der Tabs aus dem Return Tool (Knopf «Retouren aktualisieren»). Die Oberfläche lädt beide einmal und sucht im Gerät. */
const REUSE_COLS = ['PG-ID', 'Nr', 'Bezeichnung', 'Marke', 'Kategorie', 'Neuwert CHF', 'Wert Bubble CHF', 'Menge', 'Lagerort', 'Kanal', 'Quelle', 'Ort Sammelstelle', 'Status'];
const RET_COLS = ['PG-ID', 'Bezeichnung', 'Menge', 'EAN', 'OVP CHF', 'Lagerort'];
const KAT_COLS = ['Bezeichnung', 'Kategorie PG', 'Preisgruppe PG', 'Kategorie Brocki', 'Kassenkategorie Brocki', 'Quelle', 'Bestimmt am'];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('Heilsarmee Tool')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Heilsarmee Tool')
    .addItem('Setup ausführen', 'setup')
    .addItem('Reporting für ein Lot erstellen', 'menuReporting')
    .addItem('Web-App-Link anzeigen', 'showAppUrl').addToUi();
}
function showAppUrl() {
  const u = ScriptApp.getService().getUrl();
  SpreadsheetApp.getUi().alert(u ? 'Web-App: ' + u : 'Noch keine Bereitstellung (Bereitstellen → Neue Bereitstellung → Web-App).');
}
function menuReporting() {
  const ui = SpreadsheetApp.getUi(), r = ui.prompt('Reporting', 'Lot-ID (z. B. BRO-1):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const out = reporting(r.getResponseText());
  ui.alert('Tab «' + out.tab + '» erstellt: ' + out.stuecke + ' Stücke, ' + out.pruefen + ' Kategorien zu prüfen.');
}

/* ============================== Hilfen ============================== */
const str_ = (v) => (v == null ? '' : String(v)).trim();
function zahl_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = str_(v).replace(/CHF/i, '').replace(/['’\s]/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}
const eanNorm_ = (v) => str_(v).replace(/\D/g, '').replace(/^0+/, '');          // UPC-A (12) = EAN-13 mit führender 0
/* 09.12.2026: Scanner mit US-Tastatur tippen auf der Schweizer Tastatur «PG'123» statt «PG-123»: Apostrophe gelten wie ein Bindestrich */
const pgNorm_ = (v) => str_(v).toUpperCase().replace(/[–—'’‘`´\s]/g, '-').replace(/-+/g, '-');
const fmtZeit_ = (d) => Utilities.formatDate(d, TZ, 'dd.MM.yyyy HH:mm');
function nutzer_() { try { return Session.getActiveUser().getEmail() || ''; } catch (e) { return ''; } }

/** Preisstufen bis mindestens «bis» (über 59 in 10er-Schritten). */
function stufen_(bis) {
  const s = STUFEN_BASIS.slice();
  while (s[s.length - 1] < bis) s.push(s[s.length - 1] + 10);
  return s;
}
/** Neupreis × (1 − Rabatt), auf die nächstgelegene Preisstufe (bei Gleichstand die höhere). null ohne Neupreis. */
function preisVorschlag_(neupreis, rabatt) {
  const n = zahl_(neupreis), r = zahl_(rabatt);
  if (n == null || n <= 0 || r == null || r < 0 || r >= 1) return null;
  const roh = n * (1 - r), s = stufen_(roh + 10);
  let best = s[0];
  s.forEach((x) => { if (Math.abs(x - roh) < Math.abs(best - roh) - 1e-9 || (Math.abs(Math.abs(x - roh) - Math.abs(best - roh)) < 1e-9 && x > best)) best = x; });
  return Math.round(best * 100) / 100;
}

function getConfig_() {
  const c = {};
  CONFIG_DEFAULTS.forEach((d) => { c[d[0]] = d[1]; });
  const sh = SpreadsheetApp.getActive().getSheetByName('Config');
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach((r) => { if (str_(r[0]) && str_(r[1]) !== '') c[str_(r[0])] = r[1]; });
  ['RABATT_NEU', 'RABATT_GEBRAUCHT'].forEach((k) => {
    let v = zahl_(c[k]); if (v != null && v >= 1) v = v / 100;                   // 75 → 0.75
    c[k] = v != null && v >= 0 && v < 1 ? v : CONFIG_DEFAULTS.filter((d) => d[0] === k)[0][1];
  });
  return c;
}

/* ---------- Admin (1.6.0) ---------- */
const SUCHE_WERTE = ['Alles', 'Nur Retouren', 'Nur Reuse'];
function admins_() { return String(getConfig_().ADMINS || '').toLowerCase().split(/[,;\s]+/).filter(Boolean); }
function istAdmin_() { const a = admins_(); if (!a.length || a.indexOf('alle') >= 0 || a.indexOf('*') >= 0) return true; const m = nutzer_().toLowerCase(); return !!m && a.indexOf(m) >= 0; }
function nurAdmin_() { if (!istAdmin_()) throw new Error('Nur für Admins.'); }
function sucheWert_() { const v = str_(getConfig_().SUCHE); return SUCHE_WERTE.indexOf(v) >= 0 ? v : 'Alles'; }
/** Wert im Tab «Config» setzen (Zeile suchen, sonst anhängen). */
function configSetzen_(key, wert) {
  const sh = tab_('Config', ['Schlüssel', 'Wert', 'Erklärung']), n = sh.getLastRow() - 1;
  const keys = n > 0 ? sh.getRange(2, 1, n, 1).getValues().map((r) => str_(r[0])) : [], i = keys.indexOf(key);
  if (i >= 0) sh.getRange(i + 2, 2).setValue(wert);
  else { const d = CONFIG_DEFAULTS.filter((x) => x[0] === key)[0]; sh.appendRow([key, wert, d ? d[2] : '']); }
}
/** Admin: Suche auf Alles, Nur Retouren oder Nur Reuse stellen. Gilt für alle Geräte ab dem nächsten Start. */
function sucheSetzen(wert) {
  nurAdmin_();
  wert = str_(wert);
  if (SUCHE_WERTE.indexOf(wert) < 0) throw new Error('Unbekannte Einstellung.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { configSetzen_('SUCHE', wert); } finally { lock.releaseLock(); }
  return { suche: wert };
}

function tab_(name, cols) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); }
  if (cols && sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#EFEFEF');
    sh.setFrozenRows(1);
  }
  return sh;
}
function zeilen_(sh, cols) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, cols.length).getValues().map((r, i) => { const o = { _zeile: i + 2 }; cols.forEach((k, j) => { o[k] = r[j]; }); return o; });
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(TZ);
  const cf = tab_('Config', ['Schlüssel', 'Wert', 'Erklärung']);
  const da = cf.getLastRow() > 1 ? cf.getRange(2, 1, cf.getLastRow() - 1, 1).getValues().map((r) => str_(r[0])) : [];
  CONFIG_DEFAULTS.forEach((d) => { if (da.indexOf(d[0]) < 0) cf.appendRow(d); });
  tab_('Lots', LOT_COLS); tab_('Stücke', ST_COLS); tab_('Kategorien', KAT_COLS);
  const ps = tab_('Preisstufen', ['Preisstufe CHF']);
  if (ps.getLastRow() < 2) ps.getRange(2, 1, 22, 1).setValues(stufen_(250).slice(0, 22).map((x) => [x]));
  const s1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('Tabellenblatt1');
  if (s1 && s1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s1);
  return 'ok';
}

/* ============================== Return Tool lesen ============================== */
/** Liest einen Tab des Return Tools (Kopfzeile wird gesucht: Zeile mit «ID» und «Barcode»). null = Tab fehlt oder ohne Kopfzeile. */
function rtTab_(ss, name) {
  const sh = ss.getSheetByName(name);
  if (!sh) return null;
  const werte = sh.getDataRange().getDisplayValues();
  let kopf = -1;
  for (let i = 0; i < Math.min(20, werte.length); i++) if (werte[i].indexOf('ID') >= 0 && werte[i].indexOf('Barcode') >= 0) { kopf = i; break; }
  if (kopf < 0) return null;
  const k = werte[kopf], ix = (n) => k.indexOf(n);
  const out = [];
  for (let i = kopf + 1; i < werte.length; i++) {
    const r = werte[i], id = str_(r[ix('ID')]);
    if (!id) continue;
    out.push({ id: id, bez: str_(r[ix('Bezeichnung')]), menge: zahl_(r[ix('#')]) || 1, ean: str_(r[ix('Barcode')]), ovp: zahl_(r[ix('OVP')]),
      kat: str_(r[ix('Kategorie')]), ort: str_(r[ix('Lagerort')]), link: str_(r[ix('Link')]) });
  }
  return out;
}

/** Tab Heilsarmee (Haupttab). Cache 60 s. */
function returnTool_() {
  const cache = CacheService.getScriptCache(), hit = cache.get('ha-rt');
  if (hit) return JSON.parse(hit);
  const cfg = getConfig_();
  const ss = SpreadsheetApp.openById(str_(cfg.RETURN_TOOL_ID));
  if (!ss.getSheetByName(str_(cfg.RETURN_TAB))) throw new Error('Tab «' + cfg.RETURN_TAB + '» im Return Tool nicht gefunden.');
  const out = rtTab_(ss, str_(cfg.RETURN_TAB));
  if (!out) throw new Error('Kopfzeile im Tab «' + cfg.RETURN_TAB + '» nicht gefunden (Spalten ID und Barcode).');
  try { cache.put('ha-rt', JSON.stringify(out), 60); } catch (e) { /* zu gross für den Cache: ohne */ }
  return out;
}

/** Die übrigen Tabs aus RETURN_TABS (ohne Haupttab, ohne Archive). Kurzform im Cache, 30 min, in Stücken (je max. 90 KB).
 *  frisch = true liest neu (Suche ohne Treffer), aber höchstens alle 2 Minuten – sonst kostet jedes «nicht gefunden» rund 10 s. Ein fehlender Tab wird übersprungen. */
const RT2_KEY = 'ha-rt2', RT2_SEK = 1800, RT2_STUECK = 90000;
function rtWeitere_(frisch) {
  const cache = CacheService.getScriptCache();
  if (frisch) { const alt = Date.now() - Number(cache.get(RT2_KEY + '-t') || 0); if (alt < 120000) frisch = false; }
  if (!frisch) {
    try {
      const n = Number(cache.get(RT2_KEY + '-n') || 0);
      if (n > 0) {
        const keys = []; for (let i = 0; i < n; i++) keys.push(RT2_KEY + '-' + i);
        const teile = cache.getAll ? cache.getAll(keys) : keys.reduce((o, k) => { o[k] = cache.get(k); return o; }, {});
        if (keys.every((k) => teile[k])) return JSON.parse(keys.map((k) => teile[k]).join('')).map((a) => ({ id: a[0], bez: a[1], menge: a[2], ean: a[3], ovp: a[4], ort: a[5] }));
      }
    } catch (e) { /* Cache kaputt: neu lesen */ }
  }
  const cfg = getConfig_(), haupt = str_(cfg.RETURN_TAB);
  const tabs = String(cfg.RETURN_TABS || '').split(',').map((t) => t.trim()).filter((t) => t && t !== haupt && !/^archiv/i.test(t));
  const ss = SpreadsheetApp.openById(str_(cfg.RETURN_TOOL_ID));
  const out = [];
  tabs.forEach((t) => { const l = rtTab_(ss, t); if (l) l.forEach((x) => out.push(x)); });
  try {
    const txt = JSON.stringify(out.map((x) => [x.id, x.bez, x.menge, x.ean, x.ovp, x.ort])), teile = {};
    let n = 0; for (let i = 0; i < txt.length; i += RT2_STUECK) teile[RT2_KEY + '-' + (n++)] = txt.slice(i, i + RT2_STUECK);
    teile[RT2_KEY + '-n'] = String(n); teile[RT2_KEY + '-t'] = String(Date.now());
    if (cache.putAll) cache.putAll(teile, RT2_SEK); else Object.keys(teile).forEach((k) => cache.put(k, teile[k], RT2_SEK));
  } catch (e) { /* zu gross für den Cache: ohne */ }
  return out;
}

/** Ganze Liste: Heilsarmee zuerst, dann die übrigen Tabs; dieselbe PG-ID nur einmal. */
function rtAlle_(frisch) {
  const gesehen = {}, out = [];
  returnTool_().concat(rtWeitere_(frisch)).forEach((x) => { const k = pgNorm_(x.id) || x.id; if (gesehen[k]) return; gesehen[k] = 1; out.push(x); });
  return out;
}

/** PG-IDs, die schon in einem Lot stehen → { pgid: posId } */
function vergeben_() {
  const m = {};
  zeilen_(tab_('Stücke', ST_COLS), ST_COLS).forEach((s) => { const p = pgNorm_(s['PG-ID']); if (p) m[p] = s['Pos-ID'] + ' (' + s['Lot'] + ')'; });
  return m;
}

/** Suche: EAN (exakt), PG-ID (exakt) oder Teil der Bezeichnung. Freie Stücke zuerst. */
function suche_(q, liste, verg) {
  q = str_(q);
  if (!q) return [];
  const e = eanNorm_(q), p = pgNorm_(q);
  let treffer;
  if (/^\d{6,14}$/.test(q.replace(/\s/g, ''))) treffer = liste.filter((x) => e && eanNorm_(x.ean) === e);
  else if (/^PG-?\d+$/i.test(p)) treffer = liste.filter((x) => pgNorm_(x.id) === p.replace(/^PG(\d)/, 'PG-$1'));
  else {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean);
    treffer = liste.filter((x) => { const b = (x.bez + ' ' + x.id).toLowerCase(); return w.every((t) => b.indexOf(t) >= 0); });
  }
  return treffer.map((x) => Object.assign({}, x, { vergeben: verg[pgNorm_(x.id)] || '' }))
    .sort((a, b) => (a.vergeben ? 1 : 0) - (b.vergeben ? 1 : 0)).slice(0, 12);
}

/* ============================== Eingelesene Daten (1.5.0) ============================== */
/** CSV-Text → Zeilen. Trennzeichen Komma oder Strichpunkt (aus der Kopfzeile), Felder in Anführungszeichen, auch mit Zeilenumbruch. */
function csv_(text) {
  text = String(text || '').replace(/^﻿/, '');
  const kopf = text.split(/\r?\n/)[0] || '', tr = kopf.split(';').length > kopf.split(',').length ? ';' : ',';
  const out = []; let z = [], f = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else inQ = false; } else f += ch; continue; }
    if (ch === '"') inQ = true;
    else if (ch === tr) { z.push(f); f = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; z.push(f); f = ''; if (z.some((x) => x !== '')) out.push(z); z = []; }
    else f += ch;
  }
  z.push(f); if (z.some((x) => x !== '')) out.push(z);
  return out;
}
/** Spaltennamen: mein Export («PG-ID», «Beschreibung» …) und der Bubble-Export «Core Objects» von Stefan. */
const REUSE_KOPF = { id: ['pg-id', 'core pg id - readable'], nr: ['nr', 'core pg id - nr'], bez: ['beschreibung', 'bezeichnung', 'core - desc full'], marke: ['marke', 'core - desc brand'],
  kat: ['kategorie', 'core - category'], neuwert: ['neuwert chf', 'value - new'], wert: ['wert angenommen chf', 'wert bubble chf', 'value - assumed'], menge: ['menge', 'core - amount'],
  ort: ['lagerort', 'core - storage location'], kanal: ['kanal', 'sales channel'], quelle: ['quelle', 'core - source'], sammel: ['ort sammelstelle'], status: ['status', 'core - 1 - status'] };
/** Ort der Sammelstelle aus dem Namen der Quelle, wenn der Export keine Spalte «Ort Sammelstelle» hat. Unbekannt: leer. */
function sammelOrt_(quelle) {
  const q = str_(quelle).toLowerCase();
  const m = [[/w[äa]di|w[äa]denswil/, 'Wädenswil'], [/muri/, 'Muri'], [/thun/, 'Thun'], [/bern/, 'Bern'], [/volketswil/, 'Volketswil'], [/riehen/, 'Riehen'], [/basel/, 'Basel'], [/z[üu]rich/, 'Zürich']];
  for (let i = 0; i < m.length; i++) if (m[i][0].test(q)) return m[i][1];
  return '';
}
/** Text gegen Formeln schützen (ein Export-Text, der mit = + oder @ beginnt, soll im Sheet Text bleiben: Leerschlag davor, beim Lesen fällt er weg). */
const txt_ = (v) => { const s = str_(v).replace(/\s+/g, ' '); return /^[=+@]/.test(s) ? ' ' + s : s; };

/** Export-Text → Zeilen für den Tab «Reuse». Verkaufte, entsorgte und Test-Stücke fallen weg. Wirft, wenn die Datei nicht passt. */
function reuseZeilen_(text) {
  const z = csv_(text);
  if (z.length < 2) throw new Error('Die Datei ist leer oder kein CSV.');
  const kopf = z[0].map((k) => str_(k).toLowerCase()), ix = {};
  Object.keys(REUSE_KOPF).forEach((k) => { ix[k] = -1; REUSE_KOPF[k].some((n) => { const i = k === 'kanal' ? kopf.findIndex((h) => h === n || h.indexOf(n) >= 0) : kopf.indexOf(n); if (i >= 0) ix[k] = i; return i >= 0; }); });
  if (ix.id < 0 || ix.bez < 0) throw new Error('Das ist kein Reuse-Export: Spalten «PG-ID» und «Beschreibung» fehlen.');
  const g = (r, k) => (ix[k] < 0 ? '' : str_(r[ix[k]])), out = [], gesehen = {};
  for (let i = 1; i < z.length; i++) {
    const r = z[i], id = g(r, 'id');
    if (!id || gesehen[pgNorm_(id)]) continue;
    if (/verkauft|sold|entsorgt|dispos|\[test\]/i.test(g(r, 'status'))) continue;
    gesehen[pgNorm_(id)] = 1;
    const nw = zahl_(g(r, 'neuwert')), w = zahl_(g(r, 'wert')), q = g(r, 'quelle');
    out.push([txt_(id), txt_(g(r, 'nr')), txt_(g(r, 'bez')), txt_(g(r, 'marke')), txt_(g(r, 'kat')), nw == null ? '' : nw, w == null ? '' : w, Math.max(1, Math.round(zahl_(g(r, 'menge')) || 1)),
      txt_(g(r, 'ort')), txt_(g(r, 'kanal')), txt_(q), txt_(g(r, 'sammel')) || sammelOrt_(q), txt_(g(r, 'status'))]);
  }
  if (!out.length) throw new Error('Im Export steht kein Reuse-Stück.');
  return out;
}

function stand_(k) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('HA_STAND_' + k) || 'null'); } catch (e) { return null; } }
function standSetzen_(k, n, von) { try { PropertiesService.getScriptProperties().setProperty('HA_STAND_' + k, JSON.stringify({ am: Date.now(), n: n, von: str_(von) })); } catch (e) { /* ohne Stand */ } }

/** Ersetzt den Inhalt eines Daten-Tabs (Kopfzeile bleibt). Zuerst schreiben, dann den Rest leeren: der Tab ist nie leer. */
function tabErsetzen_(name, cols, zeilen, textSpalten) {
  const sh = tab_(name, cols), alt = Math.max(0, sh.getLastRow() - 1);
  textSpalten.forEach((s) => sh.getRange(2, s, Math.max(zeilen.length, 1), 1).setNumberFormat('@'));
  sh.getRange(2, 1, zeilen.length, cols.length).setValues(zeilen);
  if (alt > zeilen.length) sh.getRange(2 + zeilen.length, 1, alt - zeilen.length, cols.length).clearContent();
}

/**
 * Reuse-Export einlesen (ersetzt den Tab «Reuse»). text = Inhalt der CSV-Datei. Die Tabs «Lots» und «Stücke» werden nicht berührt.
 * Hat die neue Datei weniger als halb so viele Stücke wie bisher, braucht es eine Bestätigung (ok = true).
 */
function reuseEinlesen(text, von, ok) {
  nurAdmin_();
  const zeilen = reuseZeilen_(text);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const alt = Math.max(0, tab_('Reuse', REUSE_COLS).getLastRow() - 1);
    if (ok !== true && alt > 0 && zeilen.length < alt / 2) throw new Error('Bitte bestätigen: Die Datei hat nur ' + zeilen.length + ' Stücke, bisher waren es ' + alt + '. Trotzdem einlesen? [bestaetigen]');
    tabErsetzen_('Reuse', REUSE_COLS, zeilen, [1, 2, 3, 4, 5, 9, 10, 11, 12, 13]);
    standSetzen_('REUSE', zeilen.length, von || nutzer_());
  } finally { lock.releaseLock(); }
  return daten();
}

/** Abbild des Return Tools in den Tab «Retouren» schreiben (alle Tabs aus RETURN_TABS, Heilsarmee zuerst, dieselbe PG-ID einmal). Das Return Tool wird nur gelesen. */
function retourenSchreiben_(von) {
  const cfg = getConfig_(), haupt = str_(cfg.RETURN_TAB);
  const tabs = [haupt].concat(String(cfg.RETURN_TABS || '').split(',').map((t) => t.trim()).filter((t) => t && t !== haupt && !/^archiv/i.test(t)));
  const ss = SpreadsheetApp.openById(str_(cfg.RETURN_TOOL_ID)), gesehen = {}, zeilen = [];
  tabs.forEach((t) => { (rtTab_(ss, t) || []).forEach((x) => {
    const k = pgNorm_(x.id) || x.id; if (gesehen[k]) return; gesehen[k] = 1;
    zeilen.push([txt_(x.id), txt_(x.bez), x.menge || 1, str_(x.ean), x.ovp == null ? '' : x.ovp, txt_(x.ort)]);
  }); });
  if (!zeilen.length) throw new Error('Im Return Tool wurde kein Stück gefunden. Die bisherigen Daten bleiben.');
  tabErsetzen_('Retouren', RET_COLS, zeilen, [1, 2, 4, 6]);
  standSetzen_('RETOUREN', zeilen.length, von || nutzer_());
  return zeilen.length;
}
/** Von Hand (Admin) oder automatisch (auto = true: jedes Gerät, aber nur wenn das Abbild älter als 12 Stunden ist). */
function retourenAktualisieren(von, auto) {
  if (auto === true) { const a = stand_('RETOUREN'); if (a && Date.now() - a.am < 12 * 3600 * 1000) return daten(); } else nurAdmin_();
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try { retourenSchreiben_(auto === true ? 'automatisch' : von); } finally { lock.releaseLock(); }
  return daten();
}

/** Beide Listen in Kurzform für die Suche im Gerät. Gibt es noch kein Abbild der Retouren, wird es einmal angelegt. */
function daten() {
  let rs = tab_('Retouren', RET_COLS);
  if (rs.getLastRow() < 2) {
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try { if (rs.getLastRow() < 2) retourenSchreiben_('automatisch'); } catch (e) { /* Return Tool nicht lesbar: ohne Retouren, die Suche fragt dann den Server */ } finally { lock.releaseLock(); }
  }
  const ret = zeilen_(rs, RET_COLS).filter((r) => str_(r['PG-ID'])).map((r) => [str_(r['PG-ID']), str_(r['Bezeichnung']), zahl_(r['Menge']) || 1, str_(r['EAN']), zahl_(r['OVP CHF']), str_(r['Lagerort'])]);
  const reuse = zeilen_(tab_('Reuse', REUSE_COLS), REUSE_COLS).filter((r) => str_(r['PG-ID'])).map((r) => [str_(r['PG-ID']), str_(r['Nr']), str_(r['Bezeichnung']), str_(r['Marke']), str_(r['Kategorie']),
    zahl_(r['Neuwert CHF']), zahl_(r['Wert Bubble CHF']), zahl_(r['Menge']) || 1, str_(r['Lagerort']), str_(r['Quelle']), str_(r['Ort Sammelstelle'])]);
  return { retouren: ret, reuse: reuse, vergeben: vergeben_(), stand: { retouren: stand_('RETOUREN'), reuse: stand_('REUSE') }, suche: sucheWert_(), jetzt: Date.now() };
}

/* ============================== Web-App-API ============================== */
function getBootstrap() {
  const cfg = getConfig_();
  if (!SpreadsheetApp.getActive().getSheetByName('Stücke')) setup();
  return { version: VERSION, rabattNeu: cfg.RABATT_NEU, rabattGebraucht: cfg.RABATT_GEBRAUCHT, stufen: stufen_(1000), lots: lots_(), user: nutzer_(),
    admin: istAdmin_(), suche: sucheWert_(), sheetUrl: SpreadsheetApp.getActive().getUrl() };
}

function lots_() {
  const st = zeilen_(tab_('Stücke', ST_COLS), ST_COLS);
  return zeilen_(tab_('Lots', LOT_COLS), LOT_COLS).map((l) => {
    const s = st.filter((x) => str_(x['Lot']) === str_(l['Lot']));
    return { lot: str_(l['Lot']), status: str_(l['Status']), eroeffnet: l['Eröffnet am'] instanceof Date ? fmtZeit_(l['Eröffnet am']) : str_(l['Eröffnet am']),
      stuecke: s.reduce((a, x) => a + (zahl_(x['Menge']) || 1), 0), summe: s.reduce((a, x) => a + (zahl_(x['Brockipreis CHF']) || 0) * (zahl_(x['Menge']) || 1), 0) };
  }).reverse();
}

function suche(q) {
  const verg = vergeben_();
  let t = suche_(q, rtAlle_(false), verg);
  if (!t.length && str_(q)) t = suche_(q, rtAlle_(true), verg);          // ohne Treffer frisch nachlesen (neu erfasste Stücke)
  return { treffer: t };
}

/* ---------- Keine doppelten Paletten (1.8.0, Jonas B. 07.12.2026) ----------
 * «Die Tools sollen keine Paletten eröffnen können, die es schon gibt.» Heilsarmee-Paletten entstehen auch im Lager Scan
 * (Sheet von Jonas M., Tab «Paletten», Spalte «Lagerort», z. B. BRO-12). Deren Namen gelten hier als vergeben, egal welcher Status.
 * Vergleich ohne Gross-/Kleinschreibung, Leerschläge und Striche: «BRO-12», «bro 12» und «BRO12» sind dieselbe Palette.
 * Ist der Lager Scan nicht lesbar, wird kein Lot eröffnet (lieber eine Fehlermeldung als eine doppelte Nummer). */
function lotSchluessel_(x) { return str_(x).toLowerCase().replace(/[\s\-–—_]+/g, ''); }

function lagerScanNamen_() {
  const id = str_(getConfig_().LAGER_SCAN_ID);
  if (!id || id.toLowerCase() === 'aus') return [];                         // «aus» = keine Prüfung (bewusst abgeschaltet; leer gilt als Standard)
  let sh = null;
  try { sh = SpreadsheetApp.openById(id).getSheetByName('Paletten'); } catch (e) { sh = null; }
  if (!sh) throw new Error('Lager Scan nicht lesbar: Es wird kein Lot eröffnet, damit keine Nummer doppelt entsteht. Bitte später nochmals oder Jonas B. melden.');
  const v = sh.getDataRange().getDisplayValues(), i = v.length ? v[0].map((h) => str_(h)).indexOf('Lagerort') : -1;
  if (i < 0) throw new Error('Lager Scan: Spalte «Lagerort» im Tab «Paletten» fehlt. Es wird kein Lot eröffnet.');
  return v.slice(1).map((r) => str_(r[i])).filter(Boolean);
}

function neuesLot(von) {
  nurAdmin_();
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const cfg = getConfig_(), sh = tab_('Lots', LOT_COLS), pre = str_(cfg.LOT_PREFIX) || 'BRO-';
    const preK = lotSchluessel_(pre), hier = zeilen_(sh, LOT_COLS).map((l) => str_(l['Lot'])), dort = lagerScanNamen_();
    let max = 0;                                                            // nur Lots mit der Vorsilbe zählen: eigene Namen (Palette-500) verschieben die Zählung nicht
    hier.concat(dort).forEach((id) => { const k = lotSchluessel_(id); if (k.indexOf(preK) !== 0) return; const z = k.slice(preK.length); if (/^\d+$/.test(z)) max = Math.max(max, Number(z)); });
    const lot = pre + (max + 1);
    sh.appendRow([lot, new Date(), str_(von) || nutzer_(), 'Offen', '', 0, 0, 0]);
    return { lot: lot, lots: lots_() };
  } finally { lock.releaseLock(); }
}

/**
 * Lot mit eigenem Namen und eigener Zahl (1.7.0, Jonas B. 04.12.2026: «manuell eine Palette erstellen, selber Name und Zahl geben»).
 * ID = Name-Zahl, z. B. Palette-3. Sonst wie jedes Lot (Stücke BRO-Art: Palette-3/1 …, Abschluss, Inventarliste als Tab).
 */
function lotVonHand(name, zahl, von) {
  nurAdmin_();
  name = str_(name).replace(/\s+/g, ' ').replace(/[\s\-–—]+$/, '');
  if (!name) throw new Error('Name fehlt.');
  if (name.length > 30) throw new Error('Name zu lang (höchstens 30 Zeichen).');
  if (!/^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _.\-]+$/.test(name)) throw new Error('Name: nur Buchstaben, Ziffern, Leerschlag, Punkt und Bindestrich.');
  const z = str_(zahl);
  if (!/^\d{1,5}$/.test(z) || Number(z) < 1) throw new Error('Zahl fehlt (1 bis 99999).');
  const lot = name + '-' + Number(z), klein = lot.toLowerCase();
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = tab_('Lots', LOT_COLS);
    if (zeilen_(sh, LOT_COLS).some((l) => str_(l['Lot']).toLowerCase() === klein)) throw new Error('Lot ' + lot + ' gibt es schon.');
    const key = lotSchluessel_(lot);                                        // 1.8.0: auch nicht, wenn es die Palette im Lager Scan schon gibt
    if (lagerScanNamen_().some((x) => lotSchluessel_(x) === key)) throw new Error('Palette ' + lot + ' gibt es schon im Lager Scan. Bitte andere Zahl.');
    // Die Inventarliste wird ein Tab mit dem Namen des Lots: kein bestehender Tab darf so heissen (er würde beim Abschluss überschrieben)
    if (SpreadsheetApp.getActive().getSheets().some((x) => str_(x.getName()).toLowerCase() === klein)) throw new Error('Im Sheet gibt es schon einen Tab «' + lot + '». Bitte andere Zahl oder anderen Namen.');
    sh.appendRow([lot, new Date(), str_(von) || nutzer_(), 'Offen', '', 0, 0, 0]);
    // Liest das Sheet den Namen als Datum oder Zahl (z. B. «Dez-4»), würden die Stücke das Lot nicht mehr finden: Zeile zurücknehmen
    const r = sh.getLastRow(), v = sh.getRange(r, 1, 1, 1).getValues()[0][0];
    if (v !== lot) { sh.deleteRow(r); throw new Error('Dieser Name geht nicht: Das Sheet liest «' + lot + '» als Datum oder Zahl. Bitte anderen Namen.'); }
    return { lot: lot, lots: lots_() };
  } finally { lock.releaseLock(); }
}

function lotStuecke(lot) {
  lot = str_(lot);
  return zeilen_(tab_('Stücke', ST_COLS), ST_COLS).filter((s) => str_(s['Lot']) === lot).map((s) => ({
    pos: s['Pos-ID'], pgid: s['PG-ID'], bez: s['Bezeichnung'], menge: zahl_(s['Menge']) || 1, zustand: s['Zustand'], ovp: zahl_(s['OVP CHF']), preis: zahl_(s['Brockipreis CHF']) })).reverse();
}

/**
 * Stück ins Lot. p = { lot, pgid, ean, bez, menge, zustand: 'Neu'|'Gebraucht', ovp, preis (optional, von Hand), quelle, ort, von, ok }.
 * Der Server rechnet den Vorschlag selbst; ein abweichender Preis gilt als «von Hand».
 */
function stueckSpeichern(p) {
  p = p || {};
  const lot = str_(p.lot), zustand = str_(p.zustand), cfg = getConfig_();
  if (!lot) throw new Error('Kein Lot offen.');
  if (zustand !== 'Neu' && zustand !== 'Gebraucht') throw new Error('Bitte Neu oder Gebraucht wählen.');
  const bez = str_(p.bez);
  if (!bez) throw new Error('Bezeichnung fehlt.');
  const ovp = zahl_(p.ovp), rabatt = zustand === 'Neu' ? cfg.RABATT_NEU : cfg.RABATT_GEBRAUCHT;
  const vorschlag = preisVorschlag_(ovp, rabatt);
  let preis = zahl_(p.preis);
  /* 1.9.0 (Jonas B. 10.12.2026): ein Preis von Hand muss eine Preisstufe der Heilsarmee sein */
  if (preis != null && !stufen_(preis + 10).some((x) => Math.abs(x - preis) < 0.001)) throw new Error('Preis CHF ' + preis.toFixed(2) + ' ist keine Preisstufe der Heilsarmee. Bitte eine Stufe aus der Liste wählen.');
  if (preis == null) preis = vorschlag;
  if (preis == null || preis <= 0) throw new Error('Preis fehlt: OVP eingeben oder Brockipreis von Hand.');
  const menge = Math.max(1, Math.round(zahl_(p.menge) || 1));
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ls = zeilen_(tab_('Lots', LOT_COLS), LOT_COLS).filter((l) => str_(l['Lot']) === lot)[0];
    if (!ls) throw new Error('Lot ' + lot + ' gibt es nicht.');
    if (str_(ls['Status']) !== 'Offen') throw new Error('Lot ' + lot + ' ist abgeschlossen.');
    const sh = tab_('Stücke', ST_COLS), alle = zeilen_(sh, ST_COLS), pg = pgNorm_(p.pgid);
    if (pg && p.ok !== true) {
      const schon = alle.filter((s) => pgNorm_(s['PG-ID']) === pg)[0];
      if (schon) throw new Error('Bitte bestätigen: ' + p.pgid + ' steht schon in ' + schon['Lot'] + ' (' + schon['Pos-ID'] + '). Trotzdem nochmals erfassen? [doppelt]');
    }
    const n = alle.filter((s) => str_(s['Lot']) === lot).reduce((a, s) => { const m = str_(s['Pos-ID']).match(/\/(\d+)$/); return Math.max(a, m ? Number(m[1]) : 0); }, 0) + 1;
    const pos = lot + '/' + n;
    const row = { 'Pos-ID': pos, 'Lot': lot, 'Erfasst am': new Date(), 'Erfasst von': str_(p.von) || nutzer_(), 'Quelle': str_(p.quelle) || (pg ? 'Retoure' : 'Von Hand'),
      'PG-ID': str_(p.pgid), 'EAN': str_(p.ean), 'Bezeichnung': bez, 'Menge': menge, 'Zustand': zustand, 'OVP CHF': ovp == null ? 'NA' : ovp,   // ohne OVP (nicht gefunden): NA (Jonas B. 03.11.2026)
      'Rabatt': rabatt, 'Vorschlag CHF': vorschlag == null ? '' : vorschlag, 'Brockipreis CHF': preis, 'Preis von Hand': vorschlag == null || Math.abs(preis - vorschlag) > 0.001 ? 'Ja' : '',
      'Lagerort RT': str_(p.ort), 'Bemerkung': str_(p.bemerkung) };
    sh.appendRow(ST_COLS.map((k) => row[k]));
    const z = sh.getLastRow();
    sh.getRange(z, ST_COLS.indexOf('EAN') + 1).setNumberFormat('@').setValue(str_(p.ean));
    return { pos: pos, preis: preis, vorschlag: vorschlag, stuecke: lotStuecke(lot) };
  } finally { lock.releaseLock(); }
}

function stueckLoeschen(pos) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = tab_('Stücke', ST_COLS), s = zeilen_(sh, ST_COLS).filter((x) => str_(x['Pos-ID']) === str_(pos))[0];
    if (!s) throw new Error(pos + ' nicht gefunden.');
    const l = zeilen_(tab_('Lots', LOT_COLS), LOT_COLS).filter((x) => str_(x['Lot']) === str_(s['Lot']))[0];
    if (l && str_(l['Status']) !== 'Offen') throw new Error('Lot ' + s['Lot'] + ' ist abgeschlossen.');
    sh.deleteRow(s._zeile);
    return { stuecke: lotStuecke(s['Lot']) };
  } finally { lock.releaseLock(); }
}

/** Lot abschliessen: Status, Summen, Reporting-Tab. */
function lotAbschliessen(lot) {
  nurAdmin_();
  lot = str_(lot);
  const sh = tab_('Lots', LOT_COLS), l = zeilen_(sh, LOT_COLS).filter((x) => str_(x['Lot']) === lot)[0];
  if (!l) throw new Error('Lot ' + lot + ' gibt es nicht.');
  const st = lotStuecke(lot);
  if (!st.length) throw new Error('Lot ' + lot + ' hat noch keine Stücke.');
  const rep = reporting(lot);
  sh.getRange(l._zeile, 4, 1, 5).setValues([['Abgeschlossen', new Date(), rep.stuecke, rep.summeOvp, rep.summePreis]]);
  return Object.assign(rep, { lots: lots_() });
}

/* ============================== Kategorien und Reporting ============================== */
let KAT_RX_ = null;
/** Kategorie aus der Bezeichnung mit den Regeln. Gibt { pg, preisgruppe, brocki, kasse, quelle } oder null. */
function kategorieRegel_(bez) {
  if (!KAT_RX_) KAT_RX_ = KAT_REGELN.map((r) => [new RegExp(r[0], 'i'), r[1], r[2]]);
  const b = str_(bez);
  for (let i = 0; i < KAT_RX_.length; i++) {
    if (KAT_RX_[i][0].test(b)) {
      const g = KAT_RX_[i][1], sub = KAT_RX_[i][2] || KAT_PG[g][1];
      return { pg: KAT_PG[g][0], preisgruppe: g, brocki: KAT_HAUPT[sub], kasse: sub, quelle: 'Regel' };
    }
  }
  return null;
}

/** KI für Bezeichnungen ohne Regel-Treffer. Nur mit Schlüssel. Gibt { bez: kat } zurück. */
function kategorieKi_(bezeichnungen) {
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key || !bezeichnungen.length) return {};
  const cfg = getConfig_(), gruppen = Object.keys(KAT_PG), kassen = Object.keys(KAT_HAUPT);
  const prompt = 'Ordne jedes Produkt genau einer Preisgruppe und einer Kassenkategorie zu.\nPreisgruppen: ' + gruppen.join(' | ') +
    '\nKassenkategorien: ' + kassen.join(' | ') + '\nAntworte nur mit JSON: [{"i":0,"preisgruppe":"…","kasse":"…"}, …]\nProdukte:\n' +
    bezeichnungen.map((b, i) => i + ': ' + b).join('\n');
  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', muteHttpExceptions: true, contentType: 'application/json',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({ model: str_(cfg.KI_MODELL) || 'claude-haiku-5-5', max_tokens: 4000, messages: [{ role: 'user', content: prompt }] }) });
  if (res.getResponseCode() !== 200) return {};
  const txt = (JSON.parse(res.getContentText()).content || []).map((c) => c.text || '').join('');
  const m = txt.match(/\[[\s\S]*\]/);
  if (!m) return {};
  const out = {};
  JSON.parse(m[0]).forEach((r) => {
    const b = bezeichnungen[r.i];
    if (b == null || !KAT_PG[r.preisgruppe] || !KAT_HAUPT[r.kasse]) return;
    out[b] = { pg: KAT_PG[r.preisgruppe][0], preisgruppe: r.preisgruppe, brocki: KAT_HAUPT[r.kasse], kasse: r.kasse, quelle: 'KI' };
  });
  return out;
}

/** Kategorien für eine Liste von Bezeichnungen: zuerst Tab «Kategorien» (gemerkt, von Hand korrigierbar), dann Regeln, dann KI. */
function kategorien_(bezeichnungen) {
  const sh = tab_('Kategorien', KAT_COLS), bekannt = {};
  zeilen_(sh, KAT_COLS).forEach((k) => { if (str_(k['Kassenkategorie Brocki'])) bekannt[str_(k['Bezeichnung'])] = { pg: str_(k['Kategorie PG']), preisgruppe: str_(k['Preisgruppe PG']), brocki: str_(k['Kategorie Brocki']), kasse: str_(k['Kassenkategorie Brocki']), quelle: str_(k['Quelle']) }; });
  const out = {}, neu = [], offen = [];
  bezeichnungen.forEach((b) => {
    b = str_(b);
    if (out[b]) return;
    if (bekannt[b]) { out[b] = bekannt[b]; return; }
    const r = kategorieRegel_(b);
    if (r) { out[b] = r; neu.push(b); } else offen.push(b);
  });
  let ki = {};
  try { ki = kategorieKi_(offen); } catch (e) { ki = {}; }
  offen.forEach((b) => { out[b] = ki[b] || { pg: '', preisgruppe: '', brocki: '', kasse: '', quelle: 'Prüfen' }; if (ki[b]) neu.push(b); });
  const jetzt = new Date();
  if (neu.length) sh.getRange(sh.getLastRow() + 1, 1, neu.length, KAT_COLS.length).setValues(neu.map((b) => [b, out[b].pg, out[b].preisgruppe, out[b].brocki, out[b].kasse, out[b].quelle, jetzt]));
  return out;
}

/** Reporting-Tab «BRO-n» (neu geschrieben bei jedem Aufruf). */
function reporting(lot) {
  lot = str_(lot);
  const st = zeilen_(tab_('Stücke', ST_COLS), ST_COLS).filter((s) => str_(s['Lot']) === lot);
  if (!st.length) throw new Error('Lot ' + lot + ' hat keine Stücke.');
  const kat = kategorien_(st.map((s) => s['Bezeichnung']));
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(lot);
  if (sh) sh.clear(); else sh = ss.insertSheet(lot);
  const kopf = ['Pos-ID', 'PG-ID', 'EAN', 'Bezeichnung', 'Menge', 'Zustand', 'Kategorie PG', 'Preisgruppe PG', 'Kategorie Brocki', 'Kassenkategorie Brocki', 'OVP CHF', 'Brockipreis CHF', 'Total Brockipreis CHF'];
  const daten = st.map((s) => {
    const k = kat[str_(s['Bezeichnung'])] || {};
    return [s['Pos-ID'], s['PG-ID'], str_(s['EAN']), s['Bezeichnung'], zahl_(s['Menge']) || 1, s['Zustand'], k.pg || '', k.preisgruppe || '', k.brocki || 'Prüfen', k.kasse || '', zahl_(s['OVP CHF']), zahl_(s['Brockipreis CHF']), null];
  });
  sh.getRange(1, 1).setValue('Lot ' + lot + ', Inventarliste für die Heilsarmee brocki.ch Bern').setFontWeight('bold');
  sh.getRange(2, 1).setValue('Erstellt am ' + fmtZeit_(new Date()));
  sh.getRange(4, 1, 1, kopf.length).setValues([kopf]).setFontWeight('bold').setBackground('#EFEFEF');
  const z0 = 5, n = daten.length;
  sh.getRange(z0, 3, n, 1).setNumberFormat('@');
  sh.getRange(z0, 1, n, kopf.length).setValues(daten);
  sh.getRange(z0, 13, n, 1).setFormulas(daten.map((d, i) => ['=E' + (z0 + i) + '*L' + (z0 + i)]));
  const zs = z0 + n;
  sh.getRange(zs, 1).setValue('Total');
  sh.getRange(zs, 5).setFormula('=SUM(E' + z0 + ':E' + (zs - 1) + ')');
  sh.getRange(zs, 11).setFormula('=SUMPRODUCT(E' + z0 + ':E' + (zs - 1) + ',K' + z0 + ':K' + (zs - 1) + ')');
  sh.getRange(zs, 13).setFormula('=SUM(M' + z0 + ':M' + (zs - 1) + ')');
  sh.getRange(zs, 1, 1, kopf.length).setFontWeight('bold').setBorder(true, null, null, null, null, null, '#000000', SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(z0, 11, n + 1, 3).setNumberFormat("#'##0.00");
  sh.getRange(1, 1, zs, kopf.length).setFontFamily('Arial').setFontSize(10);
  sh.setFrozenRows(4);
  const menge = daten.reduce((a, d) => a + d[4], 0);
  return { tab: lot, url: ss.getUrl() + '#gid=' + sh.getSheetId(), stuecke: menge,
    summeOvp: daten.reduce((a, d) => a + (d[10] || 0) * d[4], 0), summePreis: daten.reduce((a, d) => a + (d[11] || 0) * d[4], 0),
    pruefen: daten.filter((d) => d[8] === 'Prüfen').length };
}
