/* Import: vorhandene Policy Definition (JSON) → Kacheln.
   Akzeptiert: REST/„az policy definition show“ ({ name, properties: {…} }), Portal ({ mode, parameters, policyRule }),
   nur { policyRule } oder nur { if, then }. Initiativen (policyDefinitions[]) → Initiative-Modus. */
(function () {
  const D = PB_DATA;
  const PARAM_RE = /^\[parameters\('([^']+)'\)\]$/;
  const LOGIC_KEYS = ['allOf', 'anyOf', 'not'];
  const OPS = D.operators.map(o => o.op);
  const lc = s => String(s).toLowerCase();
  const CANON = {}; [...OPS, 'allOf', 'anyOf', 'not', 'field', 'value', 'count'].forEach(k => CANON[k.toLowerCase()] = k);
  // ARM-Escaping „[[…]“ entfernen (Policies aus ARM-Templates) und Schlüssel normalisieren (notequals → notEquals)
  function clean(v, inRule) {
    if (Array.isArray(v)) return v.map(x => clean(x, inRule));
    if (v && typeof v === 'object') {
      const o = {};
      Object.keys(v).forEach(k => { const ck = inRule && CANON[k.toLowerCase()] ? CANON[k.toLowerCase()] : k; o[ck] = clean(v[k], inRule && k !== 'deployment'); });
      return o;
    }
    if (typeof v === 'string' && v.startsWith('[[')) return v.slice(1);
    return v;
  }

  function parseText(text) {
    let t = String(text || '').trim();
    if (!t) throw new Error('Kein Inhalt.');
    // tolerant: führende Variablenzuweisungen / Codeblöcke entfernen
    t = t.replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '');
    try { return JSON.parse(t); } catch (e) { throw new Error('Kein gültiges JSON: ' + e.message); }
  }

  function detect(obj) {
    if (Array.isArray(obj)) obj = obj[0];
    if (!obj || typeof obj !== 'object') return null;
    const props = obj.properties || obj;
    if (props.policyDefinitions) return { kind: 'initiative', obj, props };
    if (props.policyRule) return { kind: 'policy', obj, props };
    if (obj.if && obj.then) return { kind: 'policy', obj, props: { policyRule: obj } };
    return null;
  }

  // ---------- Policy → Graph ----------
  function toGraph(obj, props) {
    props = Object.assign({}, props, { policyRule: clean(props.policyRule, true), parameters: clean(props.parameters || {}, false) });
    const s = { nodes: [], edges: [] }; let i = 0, row = 0;
    const add = (type, data) => { const id = 'i' + (i++); s.nodes.push({ id, type, x: 0, y: (row++) * 10, data }); return id; };
    const link = (from, to, toPort) => s.edges.push({ from, to, toPort });
    const meta = props.metadata || {};
    const extraMeta = Object.assign({}, meta); delete extraMeta.category; delete extraMeta.version;
    const p = add('policy', {
      name: obj.name || (props.displayName ? PB_GEN.safeName(props.displayName).toLowerCase() : 'imported-policy'),
      displayName: props.displayName || obj.name || tx('Importierte Policy'),
      description: props.description || '', category: meta.category || 'General',
      version: meta.version || props.version || '1.0.0', mode: props.mode || 'All',
      _extraMeta: Object.keys(extraMeta).length ? extraMeta : undefined
    });

    // Parameter
    const pNodes = {};
    Object.entries(props.parameters || {}).forEach(([name, def]) => {
      const m = Object.assign({}, def.metadata || {});
      const d = { name, type: def.type || 'String', displayName: m.displayName || '', description: m.description || '', strongType: m.strongType || '', assignPermissions: !!m.assignPermissions };
      delete m.displayName; delete m.description; delete m.strongType; delete m.assignPermissions;
      if (Object.keys(m).length) d._extraMeta = m;
      if (!(def.metadata && def.metadata.displayName)) d._noDisplayName = true;
      if (!def.metadata) d._noMeta = true;
      const simpleList = a => a.length && a.every(x => typeof x === 'string' && x && !x.includes(',') && !x.startsWith('['));
      if (Array.isArray(def.allowedValues)) d.allowedValues = simpleList(def.allowedValues) && lc(d.type) === 'string' ? def.allowedValues.join(', ') : JSON.stringify(def.allowedValues);
      if (def.defaultValue !== undefined) {
        const dv = def.defaultValue;
        d._hasDefault = true;
        d.defaultValue = Array.isArray(dv) ? (simpleList(dv) ? dv.join(', ') : JSON.stringify(dv))
          : typeof dv === 'object' && dv !== null ? JSON.stringify(dv) : String(dv);
      } else d.defaultValue = '';
      const extraDef = Object.assign({}, def); ['type', 'metadata', 'allowedValues', 'defaultValue'].forEach(k => delete extraDef[k]);
      if (Object.keys(extraDef).length) d._extraDef = extraDef;
      pNodes[name] = add('parameter', d);
    });

    const unknownParam = new Set();
    function paramNode(str) {
      const m = typeof str === 'string' && str.match(PARAM_RE);
      if (!m) return null;
      if (!pNodes[m[1]]) unknownParam.add(m[1]);
      return pNodes[m[1]] || null;
    }
    function valueFields(v) {
      if (Array.isArray(v)) return v.every(x => typeof x === 'string' && !x.includes(',')) ? { valueType: 'array', value: v.join(', ') } : { valueType: 'json', value: JSON.stringify(v) };
      if (typeof v === 'boolean') return { valueType: 'boolean', value: String(v) };
      if (typeof v === 'number') return { valueType: 'number', value: String(v) };
      if (v && typeof v === 'object') return { valueType: 'json', value: JSON.stringify(v) };
      return { valueType: 'string', value: v == null ? '' : String(v) };
    }
    const raw = e => add('raw', { json: JSON.stringify(e, null, 2) });

    // Ausdruck → Knoten-ID
    function expr(e) {
      if (!e || typeof e !== 'object' || Array.isArray(e)) return raw(e);
      const keys = Object.keys(e);
      if (keys.length === 1 && (keys[0] === 'allOf' || keys[0] === 'anyOf') && Array.isArray(e[keys[0]])) {
        const l = add(keys[0], {});
        e[keys[0]].forEach(c => link(expr(c), l, 'items'));
        return l;
      }
      if (keys.length === 1 && keys[0] === 'not') { const l = add('not', {}); link(expr(e.not), l, 'item'); return l; }
      if (e.count !== undefined) return raw(e);
      const lhsKey = e.field !== undefined ? 'field' : e.value !== undefined ? 'value' : null;
      const opKeys = keys.filter(k => k !== lhsKey);
      if (!lhsKey || opKeys.length !== 1 || !OPS.includes(opKeys[0]) || typeof e[lhsKey] !== 'string') return raw(e);
      const op = opKeys[0], v = e[op];
      // Ressourcentyp-Kachel, wenn eindeutig literal
      if (lhsKey === 'field' && lc(e.field) === 'type' && !paramNode(v)) {
        if ((op === 'equals' || op === 'notEquals') && typeof v === 'string' && !v.startsWith('['))
          return add('resourceType', { types: v, negate: op === 'notEquals' });
        if ((op === 'in' || op === 'notIn') && Array.isArray(v) && v.length > 1 && v.every(x => typeof x === 'string' && !x.startsWith('[')))
          return add('resourceType', { types: v.join('\n'), negate: op === 'notIn' });
      }
      const pn = paramNode(v);
      const n = add('condition', Object.assign({ source: lhsKey, field: e[lhsKey], operator: op }, pn ? { valueType: 'string', value: '' } : valueFields(v)));
      if (pn) link(pn, n, 'value');
      return n;
    }

    const rule = props.policyRule || {};
    if (rule.if) link(expr(rule.if), p, 'if');

    // Effekt
    const then = rule.then || {};
    let effRaw = then.effect || 'Audit';
    const epn = paramNode(effRaw);
    if (epn) {
      const pd = s.nodes.find(n => n.id === epn).data;
      effRaw = pd.defaultValue || (pd.allowedValues || '').split(',')[0] || 'Audit';
    }
    const det = then.details;
    // Bei parametrisiertem Effekt: Form der details entscheidet (operations → Modify, deployment → DINE …)
    let shape = null;
    if (Array.isArray(det)) shape = 'Append';
    else if (det && typeof det === 'object') shape = det.operations ? 'Modify' : det.deployment ? 'DeployIfNotExists' : det.actionNames ? 'DenyAction' : det.defaultState ? 'Manual' : det.type ? 'AuditIfNotExists' : null;
    if (epn && shape) effRaw = shape;
    const eff = Object.keys(D.effects).find(k => lc(k) === lc(String(effRaw).trim())) || 'Audit';
    const ed = { effect: eff };
    const extra = {};
    const known = new Set();
    const take = (k, f) => { if (det && det[k] !== undefined) { known.add(k); f(det[k]); } };
    if (det && typeof det === 'object' && !Array.isArray(det)) {
      take('roleDefinitionIds', v => ed.roleDefinitionIds = [].concat(v).join('\n'));
      if (eff === 'Modify') {
        take('conflictEffect', v => ed.conflictEffect = v);
        take('operations', v => ed.operations = v.map(o => Object.assign({ operation: o.operation || 'addOrReplace', field: o.field || '', value: o.value === undefined ? '' : typeof o.value === 'string' ? o.value : JSON.stringify(o.value) }, o.condition ? { condition: o.condition } : {})));
      }
      if (eff === 'AuditIfNotExists' || eff === 'DeployIfNotExists') {
        take('type', v => ed.detailsType = v);
        take('name', v => ed.detailsName = v);
        take('existenceScope', v => ed.existenceScope = v);
        take('evaluationDelay', v => ed.evaluationDelay = v);
        take('deploymentScope', v => ed.deploymentScope = v);
        take('existenceCondition', () => {});
        take('deployment', v => {
          const pr = (v && v.properties) || {};
          ed.template = JSON.stringify(pr.template || {}, null, 2);
          ed.deployParams = JSON.stringify(pr.parameters || {}, null, 2);
          const dx = Object.assign({}, pr); delete dx.template; delete dx.parameters;
          if (Object.keys(dx).length) ed._extraDeployment = dx;
          const top = Object.assign({}, v); delete top.properties;
          if (Object.keys(top).length) ed._extraDeploymentTop = top;
        });
      }
      if (eff === 'DenyAction') {
        take('actionNames', () => {});
        take('cascadeBehaviors', v => ed.cascadeRg = (v && v.resourceGroup) || '');
      }
      if (eff === 'Manual') take('defaultState', v => ed.defaultState = v);
      Object.keys(det).forEach(k => { if (!known.has(k)) extra[k] = det[k]; });
      if (Object.keys(extra).length) ed._extraDetails = extra;
    }
    if (eff === 'Append' && Array.isArray(det)) ed.appendItems = det.map(o => ({ field: o.field || '', value: typeof o.value === 'string' ? o.value : JSON.stringify(o.value) }));
    const en = add('effect', ed);
    link(en, p, 'then');
    if (epn) link(epn, en, 'param');
    if (det && det.existenceCondition) link(expr(det.existenceCondition), en, 'existence');

    return { state: s, unknownParam: [...unknownParam] };
  }

  // ---------- Vergleich Original ↔ erzeugt ----------
  function norm(v, key) {
    if (Array.isArray(v)) return v.map(x => norm(x));
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).sort().forEach(k => o[k] = norm(v[k], k)); return o; }
    if (key === 'effect' && typeof v === 'string' && !v.startsWith('[')) return v.toLowerCase();
    return v;
  }
  function diff(a, b, path, out) {
    path = path || ''; out = out || [];
    if (out.length > 5) return out;
    if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { out.push(path || '(Wurzel)'); return out; }
    if (a && typeof a === 'object') {
      const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
      ks.forEach(k => diff(a[k], b[k], path + (Array.isArray(a) ? `[${k}]` : '.' + k), out));
    } else if (a !== b) out.push(path);
    return out;
  }
  function compare(props, res) {
    const orig = norm({ policyRule: props.policyRule, parameters: props.parameters || {}, mode: props.mode || 'All' });
    const gen = norm({ policyRule: res.props.policyRule, parameters: res.props.parameters, mode: res.props.mode });
    return diff(orig, gen);
  }

  // ---------- Initiative ----------
  function toInitiative(obj, props) {
    const meta = props.metadata || {};
    return {
      name: obj.name || PB_GEN.safeName(props.displayName || 'imported-initiative').toLowerCase(),
      displayName: props.displayName || obj.name || 'Importierte Initiative', description: props.description || '',
      category: meta.category || 'General', version: meta.version || '1.0.0', scopeType: 'managementGroup', scopeId: '',
      members: props.policyDefinitions.map((r, i) => ({ kind: 'builtin', defId: r.policyDefinitionId, refId: r.policyDefinitionReferenceId || 'policy' + (i + 1),
        label: r.policyDefinitionReferenceId || r.policyDefinitionId.split('/').pop(), paramsJson: JSON.stringify(r.parameters || {}, null, 2) })),
      _params: props.parameters || {}
    };
  }

  // ---------- Ablauf ----------
  function run(text) {
    const obj = parseText(text);
    const det = detect(obj);
    if (!det) throw new Error('Keine Policy Definition erkannt (erwartet: policyRule bzw. if/then oder policyDefinitions).');
    if (det.kind === 'initiative') {
      PB_APP.importInitiative(toInitiative(det.obj, det.props));
      return tx('Initiative „{n}“ mit {k} Policies übernommen (Modus „Initiative“).', { n: det.props.displayName || det.obj.name, k: det.props.policyDefinitions.length });
    }
    const g = toGraph(det.obj, det.props);
    PB_APP.loadState(g.state, { layout: true });
    const d = compare(Object.assign({}, det.props, { policyRule: clean(det.props.policyRule, true), parameters: clean(det.props.parameters || {}, false) }), PB_APP.result);
    const rawCount = g.state.nodes.filter(n => n.type === 'raw').length;
    let msg = d.length ? tx('Importiert – kleine Abweichungen im erzeugten Code bei: {d}', { d: d.slice(0, 3).join(', ') }) : tx('Importiert – erzeugter Code entspricht dem Original');
    if (rawCount) msg += ' · ' + tx('{n} Ausdruck/Ausdrücke als JSON-Kachel übernommen', { n: rawCount });
    if (g.unknownParam.length) msg += ' · ' + tx('unbekannte Parameter') + ': ' + g.unknownParam.join(', ');
    return msg;
  }

  function open() {
    const { el, openModal } = PB_APP;
    const ta = el('textarea', { rows: 18, placeholder: 'Policy Definition hier einfügen (JSON aus Portal, GitHub, „az policy definition show“ …)', style: 'font-size:12px' });
    const err = el('div', { class: 'patb-res bad' });
    const file = el('input', { type: 'file', accept: '.json,application/json', onchange: ev => { const f = ev.target.files[0]; if (f) f.text().then(t => ta.value = t); } });
    const body = el('div', null,
      el('p', { class: 'hint' }, 'Füge eine vorhandene Policy Definition ein – z. B. eine Built-in-Policy von GitHub (Azure/azure-policy) oder aus dem Portal. Sie wird in Kacheln zerlegt und kann dann per Klick angepasst werden. Tipp: Du kannst JSON auch direkt mit Strg+V auf die Fläche einfügen.'),
      ta, el('div', { class: 'row', style: 'margin-top:8px' }, el('label', { class: 'fix hint', style: 'margin:0' }, 'oder Datei: '), file), err);
    openModal('Policy importieren', body, [['Abbrechen', null], ['Importieren', () => {
      try { PB_APP.toast(run(ta.value), 6000); } catch (e) { err.textContent = e.message; return false; }
    }, 'primary']]);
    setTimeout(() => ta.focus(), 50);
  }

  // Strg+V auf der Fläche
  document.addEventListener('paste', ev => {
    if (ev.target.closest && ev.target.closest('input, textarea, select, [contenteditable]')) return;
    if (!document.querySelector('#modal').classList.contains('hidden')) return;
    const t = (ev.clipboardData || window.clipboardData).getData('text');
    let obj; try { obj = JSON.parse(t); } catch (e) { return; }
    if (!detect(obj)) return;
    ev.preventDefault();
    if (!confirm('Eingefügte Policy Definition importieren? Die aktuelle Policy auf der Fläche wird ersetzt.')) return;
    try { PB_APP.toast(run(t), 6000); } catch (e) { alert(e.message); }
  });

  window.PB_IMP = { open, run, toGraph, detect, clean };
})();
