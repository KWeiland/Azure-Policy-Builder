/* Muster-Baukasten: Namensschemata ohne Regex zusammenklicken.
   Azure Policy kennt kein Regex, sondern:
   - match / matchInsensitively:  # = Ziffer, ? = Buchstabe, . = beliebiges Zeichen, sonst Literal; feste Länge
   - like:                        * = beliebig viele Zeichen (nur ein * erlaubt), Groß/Klein egal
   Dieser Baukasten erzeugt daraus die passenden Bedingungen. */
(function () {
  const P = {};
  P.KINDS = {
    text: { label: 'Fester Text', ph: 'z. B. st', help: 'genau dieser Text' },
    choice: { label: 'Auswahl', ph: 'z. B. prod, dev, test', help: 'einer der Werte (Komma)' },
    digits: { label: 'Ziffern', ph: 'Anzahl', help: 'z. B. 3 → 001…999', num: true },
    letters: { label: 'Buchstaben', ph: 'Anzahl', help: 'a–z', num: true },
    any: { label: 'Beliebige Zeichen', ph: 'Anzahl', help: 'feste Anzahl, jedes Zeichen', num: true },
    rest: { label: 'Beliebiger Rest', ph: '', help: 'beliebig lang – nur am Ende' }
  };
  const list = s => String(s || '').split(/[\n,;]+/).map(x => x.trim()).filter(Boolean);
  const num = v => Math.max(1, Math.min(40, parseInt(v, 10) || 1));

  // Alle Varianten (Auswahl-Segmente werden ausmultipliziert)
  P.expand = function (spec) {
    const segs = (spec.segments || []).filter(s => s.kind === 'rest' || s.kind === 'digits' || s.kind === 'letters' || s.kind === 'any' || String(s.value || '').trim());
    let variants = [{ pattern: '', literal: '', onlyLiteral: true, example: '' }];
    let rest = false;
    for (const s of segs) {
      if (s.kind === 'rest') { rest = true; break; }
      const opts = [];
      if (s.kind === 'text') opts.push({ p: s.value, lit: true, ex: s.value });
      if (s.kind === 'choice') list(s.value).forEach(v => opts.push({ p: v, lit: true, ex: v }));
      if (s.kind === 'digits') opts.push({ p: '#'.repeat(num(s.value)), lit: false, ex: '0123456789'.repeat(4).slice(1, 1 + num(s.value)) });
      if (s.kind === 'letters') opts.push({ p: '?'.repeat(num(s.value)), lit: false, ex: 'abcdefghij'.repeat(4).slice(0, num(s.value)) });
      if (s.kind === 'any') opts.push({ p: '.'.repeat(num(s.value)), lit: false, ex: 'x'.repeat(num(s.value)) });
      if (!opts.length) continue;
      const next = [];
      variants.forEach(v => opts.forEach(o => next.push({ pattern: v.pattern + o.p, literal: v.literal + (o.lit ? o.p : ''), onlyLiteral: v.onlyLiteral && o.lit, example: v.example + o.ex })));
      variants = next;
      if (variants.length > 50) break;
    }
    return variants.filter(v => v.pattern).map(v => ({ pattern: v.pattern, len: v.pattern.length, rest, onlyLiteral: v.onlyLiteral, example: v.example + (rest ? tx('beliebig') : '') }));
  };

  P.warnings = function (spec) {
    const w = [];
    const segs = spec.segments || [];
    const ri = segs.findIndex(s => s.kind === 'rest');
    if (ri >= 0 && ri < segs.length - 1) w.push(tx('„Beliebiger Rest“ muss das letzte Element sein – alles danach wird ignoriert.'));
    if (segs.some(s => (s.kind === 'text' || s.kind === 'choice') && /[#?.]/.test(s.value || ''))) w.push(tx('Die Zeichen # ? . sind in Azure-Mustern Platzhalter (Ziffer/Buchstabe/beliebig) und werden nicht wörtlich geprüft.'));
    const n = P.expand(spec).length;
    if (n > 20) w.push(tx('{n} Varianten – das erzeugt sehr viele Bedingungen. Weniger Auswahlwerte verwenden.', { n }));
    if (!n) w.push(tx('Noch kein Muster – füge Bausteine hinzu.'));
    return w;
  };

  // Einzelnes Muster prüfen (wie Azure)
  function matchOne(name, pattern, ci) {
    if (name.length !== pattern.length) return false;
    for (let i = 0; i < pattern.length; i++) {
      const p = pattern[i], c = name[i];
      if (p === '#') { if (!/[0-9]/.test(c)) return false; }
      else if (p === '?') { if (!/[A-Za-z]/.test(c)) return false; }
      else if (p === '.') { /* alles */ }
      else if (ci ? p.toLowerCase() !== c.toLowerCase() : p !== c) return false;
    }
    return true;
  }
  P.testVariant = function (name, v, ci) {
    if (v.rest) return name.length >= v.len && matchOne(name.slice(0, v.len), v.pattern, ci);
    return matchOne(name, v.pattern, ci);
  };
  P.test = function (name, spec) { return P.expand(spec).some(v => P.testVariant(name, v, spec.ci !== false)); };

  // Einzelner Operator-Test für Bedingungs-Kacheln
  P.testOperator = function (op, value, pattern) {
    const neg = /^not/.test(op);
    let r;
    if (/like/i.test(op)) {
      const re = new RegExp('^' + String(pattern).split('*').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i');
      r = re.test(value);
    } else r = matchOne(value, String(pattern), /Insensitively/.test(op));
    return neg ? !r : r;
  };

  /* Bedingungen erzeugen.
     negate=true  → „verstößt gegen Schema“ (für Deny/Audit): alle Varianten NICHT erfüllt → allOf
     negate=false → „entspricht Schema“: eine Variante erfüllt → anyOf */
  P.conditions = function (spec, field, negate) {
    field = field || 'name';
    const ci = spec.ci !== false;
    return P.expand(spec).map(v => {
      if (v.rest && v.onlyLiteral && ci) // einfacher Präfix → like
        return { source: 'field', field, operator: negate ? 'notLike' : 'like', valueType: 'string', value: v.pattern + '*' };
      const op = (negate ? 'notMatch' : 'match') + (ci ? 'Insensitively' : '');
      if (v.rest) {
        const f = `field('${field}')`;
        return { source: 'value', field: `[if(greaterOrEquals(length(${f}), ${v.len}), substring(${f}, 0, ${v.len}), '')]`, operator: op, valueType: 'string', value: v.pattern };
      }
      return { source: 'field', field, operator: op, valueType: 'string', value: v.pattern };
    });
  };

  // ---------- UI-Komponente ----------
  P.builder = function (container, spec, onChange) {
    const el = PB_APP.el;
    spec.segments = spec.segments || [];
    if (spec.ci === undefined) spec.ci = true;
    const fire = () => { draw(); onChange && onChange(spec); };
    function draw() {
      container.innerHTML = '';
      container.classList.add('patb');
      const rows = el('div', { class: 'patb-rows' });
      spec.segments.forEach((s, i) => {
        const k = P.KINDS[s.kind];
        const kindSel = el('select', { onchange: ev => { s.kind = ev.target.value; if (P.KINDS[s.kind].num && !s.value) s.value = '2'; fire(); } },
          ...Object.entries(P.KINDS).map(([kk, v]) => el('option', { value: kk, selected: kk === s.kind }, v.label)));
        const val = s.kind === 'rest' ? el('span', { class: 'patb-help' }, k.help)
          : el('input', { value: s.value || '', placeholder: k.ph, type: k.num ? 'number' : 'text', min: k.num ? 1 : undefined, oninput: ev => { s.value = ev.target.value; refreshPreview(); onChange && onChange(spec); } });
        const mv = d => { const j = i + d; if (j < 0 || j >= spec.segments.length) return; [spec.segments[i], spec.segments[j]] = [spec.segments[j], spec.segments[i]]; fire(); };
        rows.append(el('div', { class: 'patb-row seg-' + s.kind }, el('span', { class: 'patb-n' }, i + 1), kindSel, val,
          el('button', { class: 'small', title: 'nach oben', onclick: () => mv(-1) }, '↑'),
          el('button', { class: 'small', title: 'entfernen', onclick: () => { spec.segments.splice(i, 1); fire(); } }, '×')));
      });
      if (!spec.segments.length) rows.append(el('div', { class: 'hint' }, 'Baue das Schema von links nach rechts aus Bausteinen zusammen:'));
      const add = el('div', { class: 'chips' }, ...Object.entries(P.KINDS).map(([kk, v]) => el('button', { class: 'chip-b', title: v.help, onclick: () => {
        const def = { text: '', choice: '', digits: '3', letters: '2', any: '1', rest: '' }[kk];
        const ri = spec.segments.findIndex(x => x.kind === 'rest');
        if (ri >= 0 && kk !== 'rest') spec.segments.splice(ri, 0, { kind: kk, value: def }); else if (ri < 0) spec.segments.push({ kind: kk, value: def });
        fire();
      } }, '+ ' + v.label)));
      const ci = el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: spec.ci, onchange: ev => { spec.ci = ev.target.checked; refreshPreview(); onChange && onChange(spec); } }), 'Groß-/Kleinschreibung ignorieren');
      const prev = el('div', { class: 'patb-prev' });
      const testIn = el('input', { placeholder: 'Namen zum Testen eingeben …', value: spec._test || '', oninput: ev => { spec._test = ev.target.value; refreshPreview(); } });
      container.append(rows, add, ci, el('div', { class: 'field', style: 'margin-top:8px' }, el('label', null, 'Testen'), testIn), prev);
      function refreshPreview() {
        const vs = P.expand(spec);
        prev.innerHTML = '';
        const t = spec._test;
        if (t) {
          const ok = P.test(t, spec);
          prev.append(el('div', { class: 'patb-res ' + (ok ? 'ok' : 'bad') }, ok ? tx('„{t}“ passt zum Schema', { t }) : tx('„{t}“ passt nicht zum Schema', { t })));
        }
        if (vs.length) prev.append(el('div', { class: 'patb-ex' }, 'Beispiel: ', el('code', null, vs[0].example)),
          el('div', { class: 'patb-ex' }, `${tx('Erzeugte Azure-Muster')} (${vs.length}): `, ...vs.slice(0, 8).map(v => el('code', null, v.pattern + (v.rest ? '…' : '')))));
        P.warnings(spec).forEach(w => prev.append(el('div', { class: 'patb-warn' }, w)));
      }
      refreshPreview();
    }
    draw();
  };

  window.PB_PAT = P;
})();
