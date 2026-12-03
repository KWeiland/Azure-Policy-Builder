/* Zweisprachigkeit (Deutsch/English).
   - Quelltexte sind Deutsch. t('Text {x}', { x }) liefert die englische Fassung aus PB_I18N_EN (js/i18n-en.js).
   - Statische und dynamische Oberflächentexte werden zusätzlich automatisch im DOM übersetzt
     (Textknoten, title/placeholder/aria-label) – technische Inhalte (Code, JSON, Eingaben) bleiben unberührt.
   - Sprachwechsel: setzt pb.lang und lädt die Seite neu. */
(function () {
  let lang = 'de';
  try { lang = localStorage.getItem('pb.lang') || 'de'; } catch (e) { /* ignorieren */ }
  if (lang !== 'en') lang = 'de';
  window.PB_LANG = lang;
  document.documentElement.lang = lang;

  const dict = () => window.PB_I18N_EN || {};
  const EDGE = /^([\s–·:+…→←•\-]*)([\s\S]*?)([\s:.…?!•⋯]*)$/;

  function tr(s) {
    if (lang !== 'en' || s == null) return s;
    const d = dict(); s = String(s);
    if (Object.prototype.hasOwnProperty.call(d, s)) return d[s];
    const m = s.match(EDGE);
    if (m && m[2] && Object.prototype.hasOwnProperty.call(d, m[2])) return m[1] + d[m[2]] + m[3];
    return s;
  }
  function t(s, vars) {
    let r = tr(s);
    if (vars) r = String(r).replace(/\{(\w+)\}/g, (x, k) => vars[k] !== undefined && vars[k] !== null ? vars[k] : x);
    return r;
  }
  window.tx = t;
  window.PB_TR = tr;

  // Fehlende Übersetzungen sammeln (Entwicklerhilfe: PB_I18N_MISSING in der Konsole)
  const missing = new Set();
  window.PB_I18N_MISSING = missing;
  const looksGerman = s => /[äöüÄÖÜß]|\b(und|oder|nicht|mit|für|wird|ist|der|die|das|eine?|kein|auf|zu|aus|als|bei|nur|alle|Bedingung|Effekt|Wert|Feld|Kachel)\b/.test(s);

  if (lang !== 'en') { window.PB_I18N_APPLY = () => {}; return; }

  const SKIP = 'code,pre,textarea,script,style,.code,.explain,[data-noi18n],.cat-row-t,.cat-desc,.cat-d-head h3,.cat-mini-r,.nbody code,.lib .t small';
  const ATTRS = ['title', 'placeholder', 'aria-label'];

  function doText(n) {
    const p = n.parentElement;
    if (!p || p.closest(SKIP)) return;
    const v = n.nodeValue;
    if (!v || !/[A-Za-zÄÖÜäöüß]/.test(v)) return;
    const r = tr(v);
    if (r !== v) n.nodeValue = r;
    else if (looksGerman(v)) missing.add(v.trim());
  }
  function doAttrs(el) {
    if (el.closest && el.closest(SKIP) && !el.matches('input,textarea')) return;
    ATTRS.forEach(a => {
      const v = el.getAttribute && el.getAttribute(a);
      if (!v) return;
      const r = tr(v);
      if (r !== v) el.setAttribute(a, r); else if (looksGerman(v)) missing.add(v.trim());
    });
  }
  function apply(root) {
    if (!root) return;
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    doAttrs(root);
    root.querySelectorAll('[title],[placeholder],[aria-label]').forEach(doAttrs);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) doText(n);
  }
  window.PB_I18N_APPLY = apply;

  let busy = false;
  const obs = new MutationObserver(muts => {
    if (busy) return; busy = true;
    try {
      muts.forEach(m => {
        if (m.type === 'childList') m.addedNodes.forEach(apply);
        else if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doAttrs(m.target);
      });
    } finally { busy = false; }
  });
  const start = () => { apply(document.body); obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  // Dialoge
  const oa = window.alert.bind(window), oc = window.confirm.bind(window);
  window.alert = m => oa(tr(m));
  window.confirm = m => oc(tr(m));
})();

// Sprachumschalter (in der Kopfzeile)
window.PB_SET_LANG = function (l) {
  try { localStorage.setItem('pb.lang', l); } catch (e) { /* ignorieren */ }
  location.reload();
};

// Umschalter verdrahten (läuft nach dem Laden der Seite)
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('#langSwitch [data-l]').forEach(b => {
    b.classList.toggle('active', b.dataset.l === window.PB_LANG);
    b.onclick = () => { if (b.dataset.l !== window.PB_LANG) window.PB_SET_LANG(b.dataset.l); };
  });
});
