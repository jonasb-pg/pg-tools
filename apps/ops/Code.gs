/**
 * OPS TOOL (Server) – zeigt das Sheet «OPS PLANUNG» als Tool. Auftrag Jonas B. 03.12.2026.
 *
 * Grundsatz: Das Sheet bleibt die Datenbasis und rechnet weiter selbst (Tab BERECHNUNG). Das Tool liest den fertigen Plan aus
 * BERECHNUNG und schreibt nur an drei Stellen: ÄNDERUNGEN (Fehltage, Ersatz & Zusatz), WÜNSCHE (Frei- und Ferienwünsche vom Team)
 * und TOOL LOG. Die Tabs LINKS und INFOS (Türcode, WLAN usw.) füllt das Kernteam im Sheet, das Tool zeigt sie nur an. STANDARDWOCHE, KALENDER (inkl. Spezial) und STAMMDATEN werden nur gelesen und weiterhin im Sheet gepflegt.
 * Das Script ist ein eigenes Projekt und nicht ans Sheet gebunden («kein Script im Sheet», Regel Jonas B. Okt 2026).
 *
 * Rollen: Wer mit einer Mail aus TOOL › KERNTEAM angemeldet ist, sieht die Planung (eintragen, löschen, Wünsche entscheiden).
 * Alle anderen sehen die Team-Ansicht (Kalender, eigene Wünsche, Links). Die Prüfung läuft auf dem Server.
 */
const VERSION = '1.2.0';
/* 1.2.0 (Jonas B. 03.12.2026, «Go ohne Code»): Dasselbe Script läuft in zwei Projekten.
   «Ops Tool» (Kernteam, nur Pretty-Good-Konten) und «Ops Team» (öffentlicher Link für Mitarbeitende ohne Pretty-Good-Konto).
   Das Projekt «Ops Team» hat zusätzlich die Datei Modus.gs mit `const OEFFENTLICH = true;`. Dort gibt es keine Planung:
   niemand ist Kernteam, verdeckte Infos (Türcode, Passwörter) werden nicht ausgeliefert, pro Person höchstens 10 offene Wünsche. */
const OEFF = typeof OEFFENTLICH !== 'undefined' && OEFFENTLICH === true;
const MAX_OFFEN = 10;
const TZ = 'Europe/Zurich';
const SHEET_ID = '1_ZQ5Pukprq9G8uXo4D3ip6_tlwuizQVkE_ASsMgdQkk';
const TAB = { AEND: 'ÄNDERUNGEN', BER: 'BERECHNUNG', STAMM: 'STAMMDATEN', CHECK: 'CHECK-IN', WUN: 'WÜNSCHE', LINKS: 'LINKS', INFOS: 'INFOS', TOOL: 'TOOL', LOG: 'TOOL LOG' };
const WUN_COLS = ['ID', 'Eingegangen am', 'Person', 'Art', 'Von', 'Bis', 'Halber Tag', 'Bemerkung', 'Status', 'Entschieden von', 'Entschieden am', 'Antwort', 'Gesendet von'];
const LINK_COLS = ['Titel', 'Link', 'Beschreibung', 'Sichtbar für (Alle / Kernteam)'];
/* INFOS: Türcode, WLAN usw. Die Werte trägt das Kernteam im Sheet ein; sie stehen nie im Code (Regel: keine Zugangsdaten im Repo). */
const INFO_COLS = ['Titel', 'Inhalt', 'Verdeckt zeigen (Ja / Nein)', 'Sichtbar für (Alle / Kernteam)'];
const TOOL_COLS = ['Schlüssel', 'Wert', 'Erklärung'];
const LOG_COLS = ['Zeit', 'Wer', 'Aktion', 'Details'];
const TOOL_DEFAULTS = [
  ['KERNTEAM', 'jonas.b@pretty-good.ch', 'Mail-Adressen mit Zugriff auf die Planung, mit Komma getrennt'],
  ['WOCHEN_VORAUS', 8, 'So viele Wochen ab der aktuellen Woche zeigt das Tool'],
];
const ARTEN = ['Frei', 'Ferien'];
const AEND_START = 5;          // erste Datenzeile im Tab ÄNDERUNGEN
const BER_START = 6;           // erste Datenzeile im Tab BERECHNUNG (Spalten H:M = Datum, Schicht, Wer, Aufgaben, Spezial, Fehlt)
const LANG_TAGE = 31;          // ab so vielen Tagen fragt das Tool nach (Tippfehler im Jahr, Befund 03.12.2026)

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle(OEFF ? 'Ops Team' : 'Ops Tool')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ============================== Hilfen ============================== */
const str_ = (v) => (v == null ? '' : String(v)).trim();
const ss_ = () => SpreadsheetApp.openById(SHEET_ID);
function nutzer_() { try { return str_(Session.getActiveUser().getEmail()).toLowerCase(); } catch (e) { return ''; } }
const istDatum_ = (v) => Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime());
/** Datum → 'yyyy-MM-dd' (Zeitzone Zürich). '' wenn kein Datum. */
function iso_(d) { return istDatum_(d) ? Utilities.formatDate(d, TZ, 'yyyy-MM-dd') : ''; }
/** 'yyyy-MM-dd' → Datum (Mittag, damit Sommer- und Winterzeit den Tag nicht verschieben). null wenn ungültig. */
function datum_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str_(s));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null;
}
/** Wert fürs Sheet: Mitternacht, damit die Zelle ein reines Datum ist. */
function zelle_(isoStr) { const d = datum_(isoStr); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function tageZwischen_(a, b) { return Math.round((datum_(b).getTime() - datum_(a).getTime()) / 86400000); }
function plusTage_(isoStr, n) { const d = datum_(isoStr); d.setDate(d.getDate() + n); return isoFest_(d); }
function isoFest_(d) { const p = (x) => (x < 10 ? '0' : '') + x; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function wochentag_(isoStr) { return (datum_(isoStr).getDay() + 6) % 7; }             // 0 = Montag … 6 = Sonntag
function montag_(isoStr) { return plusTage_(isoStr, -wochentag_(isoStr)); }
function kw_(isoStr) {
  const d = datum_(isoStr); d.setDate(d.getDate() + 3 - wochentag_(isoStr));          // Donnerstag der Woche
  const j = new Date(d.getFullYear(), 0, 4, 12);
  return 1 + Math.round(((d.getTime() - j.getTime()) / 86400000 - 3 + ((j.getDay() + 6) % 7)) / 7);
}
function heute_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function ch_(isoStr) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoStr); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
function fehler_(text) { throw new Error(text); }
/* Sprache (Jonas B. 03.12.2026): Die Oberfläche schickt 'de' oder 'en' mit, Meldungen kommen in dieser Sprache zurück. Inhalte aus dem Sheet bleiben, wie sie dort stehen. */
let LG = 'de';
function sprache_(lg) { LG = lg === 'en' ? 'en' : 'de'; }
function tx_(de, en) { return LG === 'en' ? en : de; }
function spanneTx_(von, bis) { return ch_(von) + (bis && bis !== von ? tx_(' bis ', ' to ') + ch_(bis) : ''); }

function tab_(ss, name, cols) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name, ss.getSheets().length);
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
function config_(ss) {
  const c = {};
  TOOL_DEFAULTS.forEach((d) => { c[d[0]] = d[1]; });
  const sh = tab_(ss, TAB.TOOL, TOOL_COLS);
  if (sh.getLastRow() < 2) sh.getRange(2, 1, TOOL_DEFAULTS.length, 3).setValues(TOOL_DEFAULTS);
  else sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach((r) => { if (str_(r[0])) c[str_(r[0])] = r[1]; });
  return c;
}
function kern_(ss) {
  if (OEFF) return false;                                                       // öffentlicher Link: nie Planung, egal wer angemeldet ist
  const u = nutzer_();
  if (!u) return false;
  return str_(config_(ss).KERNTEAM).toLowerCase().split(/[,;\s]+/).filter(String).indexOf(u) >= 0;
}
function nurKern_(ss) { if (!kern_(ss)) fehler_(tx_('Das darf nur das Kernteam. Dein Konto ist im Tab TOOL nicht als Kernteam eingetragen.', 'Only the core team can do this. Your account is not listed as core team in the tab TOOL.')); }
function log_(ss, aktion, details) {
  try { tab_(ss, TAB.LOG, LOG_COLS).appendRow([new Date(), nutzer_(), aktion, details]); } catch (e) { /* Log darf nie blockieren */ }
}
function mitSperre_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ============================== Lesen ============================== */
function stamm_(ss) {
  const w = ss.getSheetByName(TAB.STAMM).getRange(2, 1, 59, 3).getValues();
  const personen = w.map((r) => str_(r[0])).filter(String);
  const roh = w.map((r) => str_(r[2])).filter(String);
  /* Reihenfolge wie im Kalender (Jonas B. Nov 2026): Logistik, HQ, dann die übrigen */
  const vorn = ['Logistik', 'HQ'].filter((s) => roh.indexOf(s) >= 0);
  return { personen: personen, schichten: vorn.concat(roh.filter((s) => vorn.indexOf(s) < 0)) };
}
/** Fehltage und Ersatz & Zusatz aus ÄNDERUNGEN, mit Zeilennummer. */
function aenderungen_(ss) {
  const sh = ss.getSheetByName(TAB.AEND), n = Math.max(0, sh.getLastRow() - AEND_START + 1);
  const w = n ? sh.getRange(AEND_START, 1, n, 11).getValues() : [];
  const fehl = [], ers = [];
  w.forEach((r, i) => {
    const von = iso_(r[1]);
    if (str_(r[0]) && von) fehl.push({ zeile: AEND_START + i, person: str_(r[0]), von: von, bis: iso_(r[2]) || von, bisLeer: !iso_(r[2]), grund: str_(r[3]), halb: r[4] === true });
    const dat = iso_(r[6]);
    if (str_(r[8]) && dat) ers.push({ zeile: AEND_START + i, datum: dat, schicht: str_(r[7]), person: str_(r[8]), bemerkung: str_(r[9]), halb: r[10] === true });
  });
  return { fehl: fehl, ers: ers, roh: w };
}
/** Fertig gerechneter Plan aus BERECHNUNG, in Wochen. */
function plan_(ss, st, ae, kern, wochenVoraus) {
  const sh = ss.getSheetByName(TAB.BER), n = Math.max(0, sh.getLastRow() - BER_START + 1);
  const w = n ? sh.getRange(BER_START, 8, n, 6).getValues() : [];
  const tage = {};
  w.forEach((r) => {
    const d = iso_(r[0]), s = str_(r[1]);
    if (!d || !s) return;
    (tage[d] = tage[d] || {})[s] = { s: s, wer: str_(r[2]), auf: str_(r[3]).split('\n').map(str_).filter(String), spez: str_(r[4]), fehlt: str_(r[5]) };
  });
  const heute = heute_(), grenze = plusTage_(montag_(heute), 7 * (Number(wochenVoraus) || 8) + 6);
  const wochen = {};
  Object.keys(tage).sort().forEach((d) => {
    if (d > grenze || wochentag_(d) > 4) return;
    const mo = montag_(d);
    const wo = wochen[mo] = wochen[mo] || { mo: mo, kw: kw_(mo), tage: [] };
    wo.tage.push({
      d: d,
      schichten: st.schichten.filter((s) => tage[d][s]).map((s) => tage[d][s]),
      abw: ae.fehl.filter((f) => f.von <= d && f.bis >= d).map((f) => (kern ? { p: f.person, halb: f.halb, grund: f.grund } : { p: f.person, halb: f.halb })),
    });
  });
  return Object.keys(wochen).sort().map((k) => wochen[k]);
}
function infos_(ss) {
  const sh = ss.getSheetByName(TAB.CHECK);
  if (!sh) return [];
  const w = sh.getRange(1, 1, Math.min(sh.getLastRow(), 60), 1).getValues().map((r) => str_(r[0]));
  const i = w.indexOf('Neue Infos');
  if (i < 0) return [];
  const out = [];
  for (let j = i + 1; j < w.length && w[j]; j++) out.push(w[j]);
  return out;
}
function links_(ss, kern) {
  return zeilen_(tab_(ss, TAB.LINKS, LINK_COLS), LINK_COLS).map((r) => ({ titel: str_(r[LINK_COLS[0]]), url: str_(r[LINK_COLS[1]]), text: str_(r[LINK_COLS[2]]), kern: /kern/i.test(str_(r[LINK_COLS[3]])) }))
    .filter((l) => l.titel && /^https?:\/\//i.test(l.url) && (kern || !l.kern));
}
function wissen_(ss, kern) {
  return zeilen_(tab_(ss, TAB.INFOS, INFO_COLS), INFO_COLS).map((r) => ({ titel: str_(r[INFO_COLS[0]]), inhalt: str_(r[INFO_COLS[1]]), verdeckt: /^(ja|x|true|wahr)$/i.test(str_(r[INFO_COLS[2]])), kern: /kern/i.test(str_(r[INFO_COLS[3]])) }))
    .filter((i) => i.titel && i.inhalt && (kern || !i.kern) && !(OEFF && i.verdeckt));
}
function wunsch_(r) {
  return { id: str_(r.ID), am: istDatum_(r['Eingegangen am']) ? Utilities.formatDate(r['Eingegangen am'], TZ, 'dd.MM.yyyy HH:mm') : '', person: str_(r.Person), art: str_(r.Art),
    von: iso_(r.Von), bis: iso_(r.Bis) || iso_(r.Von), halb: r['Halber Tag'] === true, bemerkung: str_(r.Bemerkung), status: str_(r.Status) || 'Offen', antwort: str_(r.Antwort), _zeile: r._zeile };
}
function wuensche_(ss, kern, name) {
  const alle = zeilen_(tab_(ss, TAB.WUN, WUN_COLS), WUN_COLS).filter((r) => str_(r.ID)).map(wunsch_);
  return (kern ? alle : alle.filter((x) => name && x.person === name)).reverse();
}
function pensen_(ss) {
  const w = ss.getSheetByName(TAB.STAMM).getRange(3, 7, 26, 15).getDisplayValues();
  return w.filter((r) => r.some(String));
}

/** Alles für die Anzeige. name = gewählte Person in der Team-Ansicht (für «Meine Wünsche»). */
function start(name, lg) {
  if (lg) sprache_(lg);
  const ss = ss_(), cfg = config_(ss), kern = kern_(ss), st = stamm_(ss), ae = aenderungen_(ss);
  name = st.personen.indexOf(str_(name)) >= 0 ? str_(name) : '';
  const out = { version: VERSION, oeffentlich: OEFF, kern: kern, nutzer: nutzer_(), heute: heute_(), personen: st.personen, schichten: st.schichten,
    wochen: plan_(ss, st, ae, kern, cfg.WOCHEN_VORAUS), infos: infos_(ss), links: links_(ss, kern), wissen: wissen_(ss, kern), wuensche: wuensche_(ss, kern, name), arten: ARTEN };
  if (kern) {
    out.fehltage = ae.fehl; out.ersatz = ae.ers; out.pensen = pensen_(ss);
    out.sheetUrl = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit';
  }
  return out;
}

/* ============================== Prüfen ============================== */
/** Prüft einen Fehltag. Gibt { fehler } (geht nicht), { frage } (nachfragen) oder {} zurück. */
function fehltagPruefen_(p, st, ae, heute) {
  if (st.personen.indexOf(p.person) < 0) return { fehler: tx_('Bitte eine Person wählen.', 'Please choose a person.') };
  if (!datum_(p.von)) return { fehler: tx_('Bitte ein gültiges Datum bei «Von» eintragen.', 'Please enter a valid date in «From».') };
  if (p.bis && !datum_(p.bis)) return { fehler: tx_('Das Datum bei «Bis» ist ungültig.', 'The date in «To» is not valid.') };
  const bis = p.bis || p.von;
  if (bis < p.von) return { fehler: tx_('«Bis» liegt vor «Von». Bitte die Daten prüfen.', '«To» is before «From». Please check the dates.') };
  if (p.halb && bis !== p.von) return { fehler: tx_('Ein halber Tag geht nur für einen einzelnen Tag.', 'A half day only works for a single day.') };
  const fragen = [], tage = tageZwischen_(p.von, bis) + 1;
  if (tage > LANG_TAGE) fragen.push(tx_('Die Abwesenheit dauert ' + tage + ' Tage (' + ch_(p.von) + ' bis ' + ch_(bis) + ').', 'The absence lasts ' + tage + ' days (' + ch_(p.von) + ' to ' + ch_(bis) + ').'));
  if (p.von < plusTage_(heute, -14)) fragen.push(tx_('«Von» liegt in der Vergangenheit (' + ch_(p.von) + ').', '«From» is in the past (' + ch_(p.von) + ').'));
  if (p.von > plusTage_(heute, 370)) fragen.push(tx_('«Von» liegt mehr als ein Jahr in der Zukunft (' + ch_(p.von) + ').', '«From» is more than a year ahead (' + ch_(p.von) + ').'));
  const doppelt = ae.fehl.filter((f) => f.person === p.person && f.von <= bis && f.bis >= p.von);
  if (doppelt.length) fragen.push(p.person + tx_(' ist in dieser Zeit bereits als abwesend eingetragen (', ' is already marked absent in this period (') + doppelt.map((f) => spanneTx_(f.von, f.bis)).join(', ') + ').');
  return fragen.length ? { frage: fragen.join(' ') + tx_(' Trotzdem eintragen?', ' Save anyway?') } : {};
}
function ersatzPruefen_(p, st, ae, heute, planTage) {
  if (!datum_(p.datum)) return { fehler: tx_('Bitte ein gültiges Datum eintragen.', 'Please enter a valid date.') };
  if (st.schichten.indexOf(p.schicht) < 0) return { fehler: tx_('Bitte eine Schicht wählen.', 'Please choose a shift.') };
  if (st.personen.indexOf(p.person) < 0) return { fehler: tx_('Bitte eine Person wählen.', 'Please choose a person.') };
  if (wochentag_(p.datum) > 4) return { fehler: ch_(p.datum) + tx_(' ist ein Wochenende. Der Plan kennt nur Montag bis Freitag.', ' is a weekend. The plan only covers Monday to Friday.') };
  if (ae.ers.some((e) => e.datum === p.datum && e.schicht === p.schicht && e.person === p.person)) return { fehler: tx_(p.person + ' ist am ' + ch_(p.datum) + ' in ' + p.schicht + ' schon eingetragen.', p.person + ' is already entered for ' + p.schicht + ' on ' + ch_(p.datum) + '.') };
  const weg = ae.fehl.filter((f) => f.person === p.person && !f.halb && f.von <= p.datum && f.bis >= p.datum);
  if (weg.length) return { fehler: tx_(p.person + ' ist am ' + ch_(p.datum) + ' als abwesend eingetragen (' + (weg[0].grund || 'ohne Grund') + '). Der Kalender würde den Eintrag nicht zeigen. Bitte zuerst den Fehltag löschen.', p.person + ' is marked absent on ' + ch_(p.datum) + ' (' + (weg[0].grund || 'no reason') + '). The calendar would not show the entry. Please delete the absence first.') };
  const fragen = [];
  if (p.datum < heute) fragen.push(tx_('Das Datum liegt in der Vergangenheit (' + ch_(p.datum) + ').', 'The date is in the past (' + ch_(p.datum) + ').'));
  if (planTage && planTage.length && planTage.indexOf(p.datum) < 0) fragen.push(tx_('Der ' + ch_(p.datum) + ' liegt ausserhalb der Wochen, die das Sheet rechnet. Der Eintrag erscheint erst, wenn die Woche im Kalender ist.', ch_(p.datum) + ' is outside the weeks the sheet calculates. The entry only appears once that week is in the calendar.'));
  return fragen.length ? { frage: fragen.join(' ') + tx_(' Trotzdem eintragen?', ' Save anyway?') } : {};
}

/* ============================== Schreiben (Kernteam) ============================== */
/** Erste freie Zeile in einem Block von ÄNDERUNGEN (spalten = geprüfte Spalten ab 0). */
function freieZeile_(roh, spalten) {
  for (let i = 0; i < roh.length; i++) if (spalten.every((c) => str_(roh[i][c]) === '')) return AEND_START + i;
  return 0;
}
function fehltagSchreiben_(ss, p, ae) {
  const zeile = freieZeile_(ae.roh, [0, 1, 2, 3]);
  if (!zeile) fehler_(tx_('Im Tab ÄNDERUNGEN ist keine freie Zeile mehr. Bitte alte Fehltage im Sheet löschen.', 'No free row left in the tab ÄNDERUNGEN. Please delete old absences in the sheet.'));
  const bis = p.bis && p.bis !== p.von ? zelle_(p.bis) : '';
  ss.getSheetByName(TAB.AEND).getRange(zeile, 1, 1, 5).setValues([[p.person, zelle_(p.von), bis, str_(p.grund), p.halb === true]]);
  return zeile;
}
function offenDurch_(ss, st, person, von, bis) {
  const ae = aenderungen_(ss);
  const out = [];
  plan_(ss, st, ae, true, 60).forEach((w) => w.tage.forEach((t) => {
    if (t.d < von || t.d > bis) return;
    t.schichten.forEach((s) => { if (s.fehlt === person && s.wer === 'OFFEN') out.push(ch_(t.d).slice(0, 6) + ' ' + s.s); });
  }));
  return out;
}
function sauber_(p) {
  return { person: str_(p && p.person), von: str_(p && p.von), bis: str_(p && p.bis), grund: str_(p && p.grund).slice(0, 80), halb: !!(p && p.halb),
    datum: str_(p && p.datum), schicht: str_(p && p.schicht), bemerkung: str_(p && p.bemerkung).slice(0, 120) };
}

function fehltagSpeichern(p, bestaetigt, name, lg) {
  sprache_(lg);
  return mitSperre_(() => {
    const ss = ss_(); nurKern_(ss);
    p = sauber_(p);
    const st = stamm_(ss), ae = aenderungen_(ss), pr = fehltagPruefen_(p, st, ae, heute_());
    if (pr.fehler) fehler_(pr.fehler);
    if (pr.frage && !bestaetigt) return { frage: pr.frage };
    const zeile = fehltagSchreiben_(ss, p, ae);
    SpreadsheetApp.flush();
    log_(ss, 'Fehltag eingetragen', 'Zeile ' + zeile + ': ' + p.person + ' ' + ch_(p.von) + (p.bis && p.bis !== p.von ? ' bis ' + ch_(p.bis) : '') + (p.halb ? ' (halber Tag)' : '') + ' ' + p.grund);
    const offen = p.halb ? [] : offenDurch_(ss, st, p.person, p.von, p.bis || p.von);
    return { ok: true, meldung: tx_('Fehltag eingetragen.', 'Absence saved.') + (offen.length ? tx_(' Jetzt offen: ', ' Now open: ') + offen.join(', ') + '.' : ''), daten: start(name) };
  });
}
function ersatzSpeichern(p, bestaetigt, name, lg) {
  sprache_(lg);
  return mitSperre_(() => {
    const ss = ss_(); nurKern_(ss);
    p = sauber_(p);
    const st = stamm_(ss), ae = aenderungen_(ss);
    const planTage = ss.getSheetByName(TAB.BER).getRange(BER_START, 1, 260, 1).getValues().map((r) => iso_(r[0])).filter(String);
    const pr = ersatzPruefen_(p, st, ae, heute_(), planTage);
    if (pr.fehler) fehler_(pr.fehler);
    if (pr.frage && !bestaetigt) return { frage: pr.frage };
    const zeile = freieZeile_(ae.roh, [6, 7, 8, 9]);
    if (!zeile) fehler_(tx_('Im Tab ÄNDERUNGEN ist keine freie Zeile mehr. Bitte alte Einträge im Sheet löschen.', 'No free row left in the tab ÄNDERUNGEN. Please delete old entries in the sheet.'));
    ss.getSheetByName(TAB.AEND).getRange(zeile, 7, 1, 5).setValues([[zelle_(p.datum), p.schicht, p.person, p.bemerkung, p.halb === true]]);
    SpreadsheetApp.flush();
    log_(ss, 'Ersatz/Zusatz eingetragen', 'Zeile ' + zeile + ': ' + ch_(p.datum) + ' ' + p.schicht + ' ' + p.person + (p.halb ? ' (halber Tag)' : '') + ' ' + p.bemerkung);
    return { ok: true, meldung: tx_(p.person + ' ist am ' + ch_(p.datum) + ' in ' + p.schicht + ' eingetragen.', p.person + ' is entered for ' + p.schicht + ' on ' + ch_(p.datum) + '.'), daten: start(name) };
  });
}
/** Löscht einen Eintrag. «erwartet» schützt davor, eine inzwischen verschobene Zeile zu leeren. */
function aenderungLoeschen(art, zeile, erwartet, name, lg) {
  sprache_(lg);
  return mitSperre_(() => {
    const ss = ss_(); nurKern_(ss);
    const ae = aenderungen_(ss), sh = ss.getSheetByName(TAB.AEND);
    zeile = Number(zeile); erwartet = erwartet || {};
    if (art === 'fehltag') {
      const f = ae.fehl.filter((x) => x.zeile === zeile)[0];
      if (!f || f.person !== erwartet.person || f.von !== erwartet.von) fehler_(tx_('Der Eintrag hat sich im Sheet geändert. Bitte neu laden und nochmals versuchen.', 'The entry has changed in the sheet. Please refresh and try again.'));
      sh.getRange(zeile, 1, 1, 5).setValues([['', '', '', '', false]]);
      log_(ss, 'Fehltag gelöscht', 'Zeile ' + zeile + ': ' + f.person + ' ' + ch_(f.von) + (f.bis !== f.von ? ' bis ' + ch_(f.bis) : '') + ' ' + f.grund);
    } else if (art === 'ersatz') {
      const e = ae.ers.filter((x) => x.zeile === zeile)[0];
      if (!e || e.person !== erwartet.person || e.datum !== erwartet.datum) fehler_(tx_('Der Eintrag hat sich im Sheet geändert. Bitte neu laden und nochmals versuchen.', 'The entry has changed in the sheet. Please refresh and try again.'));
      sh.getRange(zeile, 7, 1, 5).setValues([['', '', '', '', false]]);
      log_(ss, 'Ersatz/Zusatz gelöscht', 'Zeile ' + zeile + ': ' + ch_(e.datum) + ' ' + e.schicht + ' ' + e.person);
    } else fehler_(tx_('Unbekannte Art.', 'Unknown type.'));
    SpreadsheetApp.flush();
    return { ok: true, meldung: tx_('Eintrag gelöscht.', 'Entry deleted.'), daten: start(name) };
  });
}

/* ============================== Wünsche ============================== */
function wunschSenden(p, name, lg) {
  sprache_(lg);
  return mitSperre_(() => {
    const ss = ss_(), st = stamm_(ss);
    p = sauber_(p);
    const art = ARTEN.indexOf(str_(p.grund)) >= 0 ? str_(p.grund) : '';
    if (st.personen.indexOf(p.person) < 0) fehler_(tx_('Bitte zuerst deinen Namen wählen.', 'Please choose your name first.'));
    if (!art) fehler_(tx_('Bitte «Frei» oder «Ferien» wählen.', 'Please choose «Day off» or «Holiday».'));
    if (!datum_(p.von)) fehler_(tx_('Bitte ein gültiges Datum bei «Von» eintragen.', 'Please enter a valid date in «From».'));
    if (p.bis && !datum_(p.bis)) fehler_(tx_('Das Datum bei «Bis» ist ungültig.', 'The date in «To» is not valid.'));
    const bis = p.bis || p.von, heute = heute_();
    if (bis < p.von) fehler_(tx_('«Bis» liegt vor «Von». Bitte die Daten prüfen.', '«To» is before «From». Please check the dates.'));
    if (p.von < heute) fehler_(tx_('Das Datum liegt in der Vergangenheit.', 'The date is in the past.'));
    if (p.halb && bis !== p.von) fehler_(tx_('Ein halber Tag geht nur für einen einzelnen Tag.', 'A half day only works for a single day.'));
    if (tageZwischen_(p.von, bis) + 1 > 60) fehler_(tx_('Der Wunsch dauert mehr als 60 Tage. Bitte die Daten prüfen oder direkt mit dem Kernteam besprechen.', 'The request is longer than 60 days. Please check the dates or talk to the core team directly.'));
    const sh = tab_(ss, TAB.WUN, WUN_COLS), da = zeilen_(sh, WUN_COLS).map(wunsch_);
    if (da.some((w) => w.person === p.person && w.status === 'Offen' && w.von === p.von && w.bis === bis)) fehler_(tx_('Diesen Wunsch hast du schon gesendet. Er ist noch offen.', 'You have already sent this request. It is still open.'));
    if (da.filter((w) => w.person === p.person && w.status === 'Offen').length >= MAX_OFFEN) fehler_(tx_('Du hast schon ' + MAX_OFFEN + ' offene Wünsche. Bitte warte auf die Antwort oder melde dich direkt beim Kernteam.', 'You already have ' + MAX_OFFEN + ' open requests. Please wait for the answer or contact the core team directly.'));
    const nr = da.reduce((m, w) => Math.max(m, Number(String(w.id).replace(/\D/g, '')) || 0), 0) + 1;
    sh.appendRow(['W-' + nr, new Date(), p.person, art, zelle_(p.von), bis !== p.von ? zelle_(bis) : '', p.halb === true, p.bemerkung, 'Offen', '', '', '', nutzer_()]);
    SpreadsheetApp.flush();
    log_(ss, 'Wunsch gesendet', 'W-' + nr + ': ' + p.person + ' ' + art + ' ' + ch_(p.von) + (bis !== p.von ? ' bis ' + ch_(bis) : ''));
    return { ok: true, meldung: tx_('Wunsch gesendet. Das Kernteam meldet sich.', 'Request sent. The core team will get back to you.'), daten: start(name) };
  });
}
function wunschZurueckziehen(id, person, name, lg) {
  sprache_(lg);
  return mitSperre_(() => {
    const ss = ss_(), sh = tab_(ss, TAB.WUN, WUN_COLS);
    const w = zeilen_(sh, WUN_COLS).map(wunsch_).filter((x) => x.id === str_(id))[0];
    if (!w || (w.person !== str_(person) && !kern_(ss))) fehler_(tx_('Wunsch nicht gefunden.', 'Request not found.'));
    if (w.status !== 'Offen') fehler_(tx_('Der Wunsch ist schon entschieden (' + w.status + ').', 'The request has already been decided (' + w.status + ').'));
    sh.getRange(w._zeile, 9, 1, 3).setValues([['Zurückgezogen', nutzer_() || w.person, new Date()]]);
    SpreadsheetApp.flush();
    log_(ss, 'Wunsch zurückgezogen', w.id + ': ' + w.person);
    return { ok: true, meldung: tx_('Wunsch zurückgezogen.', 'Request withdrawn.'), daten: start(name) };
  });
}
/** Annehmen trägt den Wunsch als Fehltag in ÄNDERUNGEN ein. */
function wunschEntscheiden(id, entscheid, antwort, bestaetigt, name, lg) {
  sprache_(lg);
  return mitSperre_(() => {
    const ss = ss_(); nurKern_(ss);
    if (['Angenommen', 'Abgelehnt'].indexOf(entscheid) < 0) fehler_(tx_('Unbekannter Entscheid.', 'Unknown decision.'));
    const sh = tab_(ss, TAB.WUN, WUN_COLS);
    const w = zeilen_(sh, WUN_COLS).map(wunsch_).filter((x) => x.id === str_(id))[0];
    if (!w) fehler_(tx_('Wunsch nicht gefunden.', 'Request not found.'));
    if (w.status !== 'Offen') fehler_(tx_('Der Wunsch ist schon entschieden (' + w.status + ').', 'The request has already been decided (' + w.status + ').'));
    const st = stamm_(ss);
    let zusatz = '';
    if (entscheid === 'Angenommen') {
      const ae = aenderungen_(ss), p = { person: w.person, von: w.von, bis: w.bis !== w.von ? w.bis : '', grund: w.art, halb: w.halb };
      const pr = fehltagPruefen_(p, st, ae, heute_());
      if (pr.fehler) fehler_(pr.fehler);
      if (pr.frage && !bestaetigt) return { frage: pr.frage };
      fehltagSchreiben_(ss, p, ae);
    }
    sh.getRange(w._zeile, 9, 1, 4).setValues([[entscheid, nutzer_(), new Date(), str_(antwort).slice(0, 200)]]);
    SpreadsheetApp.flush();
    if (entscheid === 'Angenommen' && !w.halb) { const offen = offenDurch_(ss, st, w.person, w.von, w.bis); if (offen.length) zusatz = tx_(' Jetzt offen: ', ' Now open: ') + offen.join(', ') + '.'; }
    log_(ss, 'Wunsch ' + entscheid.toLowerCase(), w.id + ': ' + w.person + ' ' + w.art + ' ' + ch_(w.von) + (w.bis !== w.von ? ' bis ' + ch_(w.bis) : ''));
    return { ok: true, meldung: (entscheid === 'Angenommen' ? tx_('Angenommen und als Fehltag eingetragen.', 'Approved and saved as absence.') : tx_('Abgelehnt.', 'Declined.')) + zusatz, daten: start(name) };
  });
}
