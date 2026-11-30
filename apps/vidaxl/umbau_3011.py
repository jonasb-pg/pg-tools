# -*- coding: utf-8 -*-
"""vidaXL Erfassung, Umbau 30.11.2026 (Jonas B.: «bleibt oft hängen, nach dem Neuladen sind die Eingaben weg»).
Der Code des Tools liegt nicht im Repo; hier stehen die Änderungen als Paare (alt → neu) auf Index.html, dazu die Teile des Originals,
auf denen sie geprüft wurden (teile/*.txt, je mit Prüfsumme gegen den Editor verglichen)."""
SUCHE_ALT_VON = "/* Suche mit Wächter (Jonas B. 06.11.2026"
SUCHE_ALT_BIS = "function appLog(art, details) {"
SUCHE_NEU = r'''/* Suche mit Wächter.
   06.11.2026 (Jonas B.): Auf dem Smartphone blieb die App nach der SKU-Eingabe zufällig hängen, obwohl der Server geantwortet hatte.
   30.11.2026 (Jonas B.: «bleibt oft hängen, nach dem Neuladen sind die Eingaben weg»). Ausführungen 25.–30.11.: 127 Stücke gespeichert, 34 Mal neu geladen,
   32 davon rund 10 s nach dem Klick auf Suchen, obwohl der Server die Suche nach 3–8 s korrekt beendet hatte. Der Wächter von 20 s kam darum nie zum Zug. Neu:
   - Nach 7 s ohne Antwort geht ein zweiter Versuch los, nach weiteren 7 s ein dritter. Die älteren laufen weiter, die erste Antwort gilt (die Suche liest nur).
   - Scheitert ein Versuch (Netzfehler), startet kurz darauf der nächste. Erst nach drei Versuchen kommt die Meldung mit «Nochmals versuchen».
   - Unter dem SKU-Feld steht, dass die Suche läuft und wie lange schon (#suchStatus), damit niemand neu lädt.
   - Dieselbe Suche zweimal (Enter doppelt, Enter und Knopf) wird ignoriert; Antworten einer älteren Suche werden verworfen.
   - Kommt die App aus dem Hintergrund zurück (Bildschirm war aus), geht sofort ein weiterer Versuch los. Jeder Fall steht im Tab Events («App: …»). */
const SUCHE = { nr: 0, id: 0, laeuft: false, v: '', start: 0, versuch: 0, offen: 0, timer: null, takt: null };
const SUCHE_WARTEN_MS = [7000, 7000, 12000];             // Wartezeit je Versuch; nach dem letzten wird aufgegeben
function submitSku() {
  const v = $('skuInput').value.trim();
  if (!v) { $('skuInput').focus(); return; }
  if (SUCHE.laeuft && SUCHE.v === v) return;
  hideSaveBanner();
  item = newItem(); item.raw = v; candidates = [];
  clearResult();
  /* Jonas B. 29.10.2026: keine Suche nach Namen. Text im SKU-Feld geht direkt als Bezeichnung in die Handeingabe. */
  if (!/^\d/.test(v)) { SUCHE.id = ++SUCHE.nr; suchEnde(); item.code = { raw: v, type: 'text', ean: '', sku: '' }; gotoManual(v); return; }
  SUCHE.v = v; SUCHE.versuch = 0; SUCHE.offen = 0; SUCHE.id = ++SUCHE.nr;
  SUCHE.laeuft = true; SUCHE.start = Date.now();
  setSearching(true);
  clearInterval(SUCHE.takt); SUCHE.takt = setInterval(suchStatus, 1000);
  sucheStarten();
  entwurfMerken();
}
function sucheStarten() {
  const id = SUCHE.id, v = SUCHE.v, versuch = ++SUCHE.versuch;
  SUCHE.offen++;
  clearTimeout(SUCHE.timer);
  SUCHE.timer = setTimeout(() => sucheZeitum(id, versuch), SUCHE_WARTEN_MS[Math.min(versuch, SUCHE_WARTEN_MS.length) - 1]);
  if (versuch > 1) appLog('Versuch ' + versuch, v + ' | nach ' + (Date.now() - SUCHE.start) + ' ms | ' + (document.hidden ? 'Hintergrund' : 'sichtbar'));
  suchStatus();
  call('lookupProduct', v).then((r) => {
    if (id !== SUCHE.id || !SUCHE.laeuft) return;                   // ältere Suche oder schon beantwortet: verwerfen
    if (SUCHE.versuch > 1) appLog('Antwort', v + ' | von Versuch ' + versuch + ' von ' + SUCHE.versuch + ' | ' + (Date.now() - SUCHE.start) + ' ms');
    suchEnde();
    /* Fehler beim Anzeigen wurden früher verschluckt (die Anzeige blieb leer): jetzt Meldung und Protokoll */
    try { sucheZeigen(r); } catch (e) { appLog('Anzeigefehler', v + ' | ' + (e && e.message)); renderError('Suche fehlgeschlagen: ' + (e && e.message)); }
    entwurfMerken();
  }).catch((e) => {
    if (id !== SUCHE.id || !SUCHE.laeuft) return;
    SUCHE.offen--;
    appLog('Suchfehler', v + ' | Versuch ' + versuch + ' | ' + (e && e.message));
    if (versuch === SUCHE.versuch && SUCHE.versuch < SUCHE_WARTEN_MS.length) {      // der jüngste Versuch ist gescheitert: kurz warten, dann der nächste
      setTimeout(() => { if (id === SUCHE.id && SUCHE.laeuft && versuch === SUCHE.versuch) sucheStarten(); }, 800);
      return;
    }
    if (SUCHE.offen > 0) return;                                     // ein anderer Versuch läuft noch
    SUCHE.id = ++SUCHE.nr; suchEnde();
    renderError('Suche fehlgeschlagen: ' + (e && e.message));
  });
}
function sucheZeigen(r) {
  if (!r) throw new Error('leere Antwort vom Server');
  item.code = r.code; item.previous = r.previous || []; item.mm = r.matchmaker || [];
  if (r.warnung) toast(r.warnung, 4000);
  if (r.found && r.product) { applyProduct(r.product); renderProduct(); return; }
  if (r.candidates && r.candidates.length) { renderCandidates(r.candidates); return; }
  if (r.code && r.code.type === 'ean') { renderNotFound(r.code); return; }
  gotoManual();                                                      // nicht gefunden: direkt Name und Preis eintragen (Jonas B. 29.10.2026)
}
function sucheZeitum(id, versuch) {
  if (id !== SUCHE.id || !SUCHE.laeuft || versuch !== SUCHE.versuch) return;
  if (versuch < SUCHE_WARTEN_MS.length) { sucheStarten(); return; }  // die älteren Versuche laufen weiter
  appLog('Keine Antwort', SUCHE.v + ' | ' + SUCHE.versuch + ' Versuche | ' + Math.round((Date.now() - SUCHE.start) / 1000) + ' s | ' + (document.hidden ? 'Hintergrund' : 'sichtbar'));
  SUCHE.id = ++SUCHE.nr; suchEnde();
  renderError('Keine Antwort vom Server. Bitte nochmals versuchen.');
}
function suchEnde() { SUCHE.laeuft = false; clearTimeout(SUCHE.timer); clearInterval(SUCHE.takt); setSearching(false); suchStatus(); }
function suchStatus() {
  const el = $('suchStatus'); if (!el) return;
  if (!SUCHE.laeuft) { el.hidden = true; el.textContent = ''; return; }
  const s = Math.max(0, Math.round((Date.now() - SUCHE.start) / 1000));
  el.hidden = false;
  el.textContent = SUCHE.versuch <= 1 ? 'Suche läuft … ' + s + ' s'
    : 'Dauert länger als üblich. ' + (SUCHE.versuch === 2 ? 'Zweiter' : 'Dritter') + ' Versuch läuft … ' + s + ' s. Bitte nicht neu laden.';
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { entwurfMerken(); return; }
  if (SUCHE.laeuft && Date.now() - SUCHE.start > 3000 && SUCHE.versuch < SUCHE_WARTEN_MS.length) sucheStarten();
});
'''
ENTWURF = r'''/* Entwurf (30.11.2026, Jonas B.: «nach dem Neuladen sind die eingegebenen Infos weg»):
   Was gerade erfasst wird (SKU, Produkt, Bezeichnung von Hand, Preis, Stand), liegt zusätzlich im Browser (localStorage «vx.entwurf»).
   Nach einem Neuladen steht es wieder da; lief eine Suche, startet sie von selbst. Gilt 30 Minuten und nur auf diesem Gerät.
   Gespeicherte Stücke sind nie im Entwurf: save() leert ihn. Jedes Neuladen mitten in einem Stück steht im Tab Events («App: Neu geladen»). */
function entwurfMerken() {
  try {
    const sku = $('skuInput').value, hand = $('manualName');
    const zeigt = !!item.product && (screen === 'entscheid' || !!$('productCard'));   // nur ein Produkt, das auch dasteht («Falsches Produkt» räumt die Anzeige, nicht item)
    if (!sku.trim() && !zeigt) { LS.set('entwurf', null); return; }
    LS.set('entwurf', { t: Date.now(), sku: sku, screen: screen, item: item, produkt: zeigt, hand: hand ? hand.value : null, sucht: SUCHE.laeuft,
      kandidaten: $('skuResult').querySelector('[onclick^="chooseCandidate"]') ? candidates : null });
  } catch (e) { /* der Entwurf darf nie stören */ }
}
function entwurfHolen() {
  const e = LS.get('entwurf', null);
  LS.set('entwurf', null);
  if (!e || !e.t || !e.item || Date.now() - e.t > 30 * 60000) return false;
  let stand = '';
  try {
    const it = Object.assign(newItem(), e.item);
    if (it.product && e.produkt) {
      item = it; $('skuInput').value = it.raw || '';
      renderProduct();
      stand = 'Produkt';
      if (e.screen === 'entscheid') { gotoEntscheid(); stand = 'Entscheid'; }
    } else if (e.hand !== null && e.hand !== undefined && it.raw) {
      item = it; $('skuInput').value = it.raw;
      gotoManual(/^\d/.test(it.raw) ? undefined : it.raw);
      if ($('manualName')) $('manualName').value = e.hand;
      stand = 'Handeingabe';
    } else if (e.kandidaten && e.kandidaten.length && it.raw) {
      item = it; $('skuInput').value = it.raw;
      renderCandidates(e.kandidaten);
      stand = 'Auswahl';
    } else if (String(e.sku || '').trim()) {
      $('skuInput').value = e.sku;
      if (e.sucht) { stand = 'Suche lief'; submitSku(); } else stand = 'SKU getippt';
    } else return false;
  } catch (err) { appLog('Entwurf nicht wiederhergestellt', String(err && err.message)); return false; }
  entwurfMerken();
  appLog('Neu geladen', String(e.sku || '') + ' | Stand: ' + stand + ' | ' + Math.round((Date.now() - e.t) / 1000) + ' s alt');
  toast('Wiederhergestellt: ' + (item.product && item.product.name ? item.product.name : 'SKU ' + String(e.sku || '')), 4000);
  return true;
}
/* Lief beim Neuladen noch ein Speichern, ist unklar, ob es angekommen ist: Hinweis zum Nachsehen und Eintrag im Protokoll. Am Speichern selbst ändert das nichts. */
function speichernOffen() {
  const s = LS.get('speichert', null);
  LS.set('speichert', null);
  if (!s || !s.t || Date.now() - s.t > 10 * 60000) return;
  appLog('Neu geladen während Speichern', String(s.sku || '') + ' | ' + String(s.name || '').slice(0, 60) + ' | ' + Math.round((Date.now() - s.t) / 1000) + ' s alt');
  toast('Beim Neuladen lief noch ein Speichern: «' + String(s.name || s.sku || '') + '». Bitte im Sheet prüfen, ob es erfasst ist.', 9000);
}
document.addEventListener('input', entwurfMerken);
window.addEventListener('pagehide', entwurfMerken);

'''
PAARE = [
 ('    <div id="saveBanner"></div>\n',
  '    <div id="saveBanner"></div>\n    <!-- Stand der Suche («Suche läuft … 5 s»), 30.11.2026 -->\n    <div id="suchStatus" class="note" role="status" hidden></div>\n'),
 ("  setTimeout(() => { const f = $('priceInput'); if (f) f.focus(); else if (!$('btnWeiter').hidden) $('btnWeiter').focus(); }, 30);\n}",
  "  setTimeout(() => { const f = $('priceInput'); if (f) f.focus(); else if (!$('btnWeiter').hidden) $('btnWeiter').focus(); }, 30);\n  entwurfMerken();\n}"),
 ("  setTimeout(() => { const f = $('manualName'); if (!f) return; f.focus(); if (name) f.setSelectionRange(f.value.length, f.value.length); }, 30);\n}",
  "  setTimeout(() => { const f = $('manualName'); if (!f) return; f.focus(); if (name) f.setSelectionRange(f.value.length, f.value.length); }, 30);\n  entwurfMerken();\n}"),
 ("  show('entscheid');\n  renderEntscheid();\n}", "  show('entscheid');\n  renderEntscheid();\n  entwurfMerken();\n}"),
 ("  setTimeout(() => { $('skuInput').focus(); $('skuInput').select(); }, 40);\n}",
  "  setTimeout(() => { $('skuInput').focus(); $('skuInput').select(); }, 40);\n  entwurfMerken();\n}"),
 ("  $('skuInput').focus();   // sofort tippbereit; show() fokussiert nach 30 ms nochmals (Handy)\n}",
  "  $('skuInput').focus();   // sofort tippbereit; show() fokussiert nach 30 ms nochmals (Handy)\n  entwurfMerken();         // leert den Entwurf: nichts mehr in Arbeit\n}"),
 ("  pending = { payload: payload, name: p.name || '', id: '' };\n",
  "  pending = { payload: payload, name: p.name || '', id: '' };\n  LS.set('speichert', { t: Date.now(), sku: payload.sku, name: payload.name });   // bis die Antwort da ist, siehe speichernOffen()\n"),
 ("    job.id = r.id;\n", "    job.id = r.id; LS.set('speichert', null);\n"),
 ("    if (!userName()) openSettings();\n    else $('skuInput').focus();\n",
  "    speichernOffen();\n    if (!userName()) openSettings();\n    else if (!entwurfHolen()) $('skuInput').focus();\n"),
 ("function init() {\n", ENTWURF + "function init() {\n"),
]
def anwenden(s):
    a = s.index(SUCHE_ALT_VON); b = s.index(SUCHE_ALT_BIS)
    assert s.count(SUCHE_ALT_VON) == 1 and s.count(SUCHE_ALT_BIS) == 1
    s = s[:a] + SUCHE_NEU + s[b:]
    for alt, neu in PAARE:
        assert s.count(alt) == 1, (s.count(alt), alt[:60])
        s = s.replace(alt, neu)
    return s
