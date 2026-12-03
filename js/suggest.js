/* Vorschlags-Engine: schlägt nach jeder Änderung passende nächste Schritte vor (1 Klick). */
(function () {
  const D = PB_DATA, G = PB_GEN;
  const A = () => PB_APP;
  const S = () => PB_APP.state;
  const byId = id => S().nodes.find(n => n.id === id);
  const policy = () => S().nodes.find(n => n.type === 'policy');
  const inc = (id, port) => S().edges.filter(e => e.to === id && e.toPort === port).map(e => byId(e.from)).filter(Boolean);
  const rtOf = t => D.resourceTypes.find(r => r.type === t);
  const typesInGraph = () => [...new Set(S().nodes.filter(n => n.type === 'resourceType' && !n.data.negate).flatMap(n => G.splitList(n.data.types)))];
  const checkLabels = () => new Set(S().nodes.map(n => n.data && n.data._check).filter(Boolean));
  const isArrayOp = op => op === 'in' || op === 'notIn';

  // ---------- Aktionen ----------
  function ensureRoot() {
    const p = policy(); const ins = inc(p.id, 'if');
    if (ins.length === 1 && ins[0].type === 'allOf') return ins[0];
    const root = A().addNode('allOf', {}, p.x - 290, p.y);
    ins.forEach(n => A().link(n.id, root.id, 'items'));
    A().link(root.id, p.id, 'if');
    return root;
  }
  function ensureType(t) {
    const ex = S().nodes.find(n => n.type === 'resourceType' && G.splitList(n.data.types).includes(t));
    if (ex) return ex;
    const root = ensureRoot();
    const n = A().addNode('resourceType', { types: t, negate: false }, root.x - 290, root.y);
    A().link(n.id, root.id, 'items');
    return n;
  }
  function addResourceType(t) {
    ensureType(t);
    const p = policy();
    if (p.data._auto) p.data.category = D.categoryFor(t);
    p.data.mode = D.modeFor(typesInGraph());
    A().commit({ layout: true });
    A().toast(tx('{x} hinzugefügt – wähle jetzt eine Prüfung', { x: tx((rtOf(t) || {}).label || t) }));
  }
  function addCheck(check, t) {
    const root = ensureRoot();
    if (t) ensureType(t);
    if (!check.conds.length) { // nur Ressourcentyp (z. B. „Öffentliche IPs verbieten“)
      const tn = ensureType(t); tn.data._check = check.label;
      finish(check); return;
    }
    const conds = check.conds.map(cd => {
      const field = cd.abs || !t ? cd.field : (cd.field.includes('/') ? cd.field : t + '/' + cd.field);
      const n = A().addNode('condition', { source: 'field', field, operator: cd.operator, valueType: cd.valueType, value: cd.value }, root.x - 580, root.y);
      if (cd.param) {
        const pn = A().addNode('parameter', Object.assign({ type: 'Array', description: '', defaultValue: cd.value }, cd.param, { displayName: tx(cd.param.displayName), name: A().uniqueParamName(cd.param.name) }), root.x - 870, root.y);
        A().link(pn.id, n.id, 'value');
      }
      return n;
    });
    let item = conds[0];
    if (conds.length > 1) { item = A().addNode('allOf', {}, root.x - 290, root.y); conds.forEach(n => A().link(n.id, item.id, 'items')); }
    item.data._check = check.label;
    let grp = inc(root.id, 'items').find(n => n.data._checks);
    if (grp) A().link(item.id, grp.id, 'items');
    else {
      const ex = inc(root.id, 'items').filter(n => n.data._check && n.type !== 'resourceType');
      if (!ex.length) A().link(item.id, root.id, 'items');
      else {
        grp = A().addNode('anyOf', { _checks: true }, root.x - 290, root.y);
        ex.forEach(x => A().link(x.id, grp.id, 'items'));
        A().link(item.id, grp.id, 'items');
        A().link(grp.id, root.id, 'items');
      }
    }
    finish(check);
  }
  function finish(check) {
    if (!inc(policy().id, 'then').length) addEffect('Deny', true);
    A().commit({ layout: true });
    A().toast(tx('„{x}“ hinzugefügt', { x: tx(check.label) }));
  }
  function addEffect(eff, silent) {
    const p = policy();
    const ex = inc(p.id, 'then')[0];
    if (ex) { ex.data.effect = eff; const pn = inc(ex.id, 'param')[0]; if (pn) { pn.data.defaultValue = eff; const av = G.splitList(pn.data.allowedValues); if (!av.includes(eff)) pn.data.allowedValues = [...av, eff].join(', '); } }
    else { const e = A().addNode('effect', { effect: eff }, p.x - 290, p.y + 260); A().link(e.id, p.id, 'then'); }
    if (!silent) A().commit({ layout: true });
  }
  function paramEffect(e) {
    const av = ['Deny', 'Audit'].includes(e.data.effect) ? ['Audit', 'Deny', 'Disabled'] : [e.data.effect, 'Disabled'];
    const pn = A().addNode('parameter', { name: A().uniqueParamName('effect'), type: 'String', displayName: tx('Effekt'), description: tx('Effekt der Policy'), allowedValues: av.join(', '), defaultValue: e.data.effect }, e.x - 290, e.y);
    A().link(pn.id, e.id, 'param'); A().commit({ layout: true }); A().toast('Effekt ist jetzt bei der Zuweisung wählbar');
  }
  function listToParam(n) {
    const last = (n.data.field.split(/[\/.\[\]']/).filter(Boolean).pop() || 'values').replace(/[^A-Za-z0-9]/g, '');
    const strong = n.data.field === 'location' ? 'location' : n.data.field === 'type' ? 'resourceTypes' : undefined;
    const pn = A().addNode('parameter', { name: A().uniqueParamName('listOf' + last.charAt(0).toUpperCase() + last.slice(1)), type: 'Array', displayName: last, description: '', defaultValue: n.data.value, strongType: strong }, n.x - 290, n.y);
    A().link(pn.id, n.id, 'value'); A().commit({ layout: true }); A().toast('Liste ist jetzt bei der Zuweisung anpassbar');
  }

  // ---------- Automatische Benennung ----------
  function autoName() {
    const p = policy(); if (!p || !p.data._auto) return false;
    const types = typesInGraph(); const checks = [...checkLabels()].map(x => tx(x));
    if (!types.length && !checks.length) return false;
    const labels = types.map(t => tx((rtOf(t) || { label: t.split('/').pop() }).label));
    const eff = (inc(p.id, 'then')[0] || { data: {} }).data.effect;
    const dn = `${labels.join(' / ') || tx('Alle Ressourcen')}: ${checks.slice(0, 3).join(', ') || tx('Regel')}${checks.length > 3 ? ' …' : ''}`;
    const verb = tx({ Deny: 'Verhindert', Audit: 'Meldet', AuditIfNotExists: 'Meldet', Modify: 'Korrigiert', DeployIfNotExists: 'Korrigiert' }[eff] || 'Prüft');
    const desc = tx('{verb} {what}, die folgende Vorgaben nicht erfüllen: {list}.', { verb, what: labels.length ? tx('Ressourcen vom Typ') + ' ' + labels.join(', ') : tx('Ressourcen'), list: checks.join('; ') || '—' });
    const before = p.data.displayName + p.data.description;
    p.data.displayName = dn; p.data.description = desc;
    p.data.name = G.safeName(dn.normalize('NFD').replace(/[̀-ͯ]/g, '')).toLowerCase().slice(0, 64);
    if (types[0]) p.data.category = D.categoryFor(types[0]);
    p.data.mode = D.modeFor(types);
    return before !== dn + desc;
  }

  // ---------- Felder automatisch ausfüllen ----------
  function autofill(n) {
    const d = n.data;
    const key = `${d.operator}|${d.value}`;
    if (d.value !== '' && d._af !== key) return null; // Nutzer hat selbst etwas eingetragen
    const f = String(d.field || '').trim();
    let hit = null;
    Object.entries(D.checks).forEach(([t, list]) => list.forEach(ch => ch.conds.length === 1 && !hit && (ch.conds[0].abs ? ch.conds[0].field : t + '/' + ch.conds[0].field) === f && (hit = ch)));
    let set = null, why = '';
    if (hit) { const cd = hit.conds[0]; set = { operator: cd.operator, value: cd.value, valueType: cd.valueType }; why = `„${tx(hit.label)}“`; }
    else if (/^location$/i.test(f)) { set = { operator: 'notIn', value: 'westeurope, germanywestcentral', valueType: 'array' }; why = tx('nur erlaubte Standorte'); }
    else if (/^tags\[/i.test(f)) { set = { operator: 'exists', value: 'false', valueType: 'boolean' }; why = tx('Tag fehlt'); }
    else if (/^type$/i.test(f)) { set = { operator: 'in', value: '', valueType: 'array' }; why = tx('Typ ist in Liste'); }
    else if (/^name$/i.test(f)) { set = { operator: 'notLike', value: 'prefix-*', valueType: 'string' }; why = tx('Name passt nicht zum Muster'); }
    else { const h = D.valueHints.find(x => x.match.test(f)); if (h && h.bool) { set = { operator: 'notEquals', value: 'true', valueType: 'boolean' }; why = tx('Einstellung nicht aktiv'); } }
    if (!set) return null;
    Object.assign(d, set); d._af = `${d.operator}|${d.value}`;
    return why;
  }

  // ---------- Vorschläge berechnen ----------
  function compute() {
    const p = policy(); if (!p) return [];
    const ifIns = inc(p.id, 'if'), eff = inc(p.id, 'then')[0];
    const types = typesInGraph(), present = checkLabels();
    const res = A().result || { issues: [] };
    const out = [];
    if (!ifIns.length && !types.length) {
      out.push({ title: '1 · Für welche Ressourcen?', items: [
        ...['Microsoft.Storage/storageAccounts', 'Microsoft.KeyVault/vaults', 'Microsoft.Sql/servers', 'Microsoft.Web/sites', 'Microsoft.Compute/virtualMachines', 'Microsoft.ContainerRegistry/registries', 'Microsoft.ContainerService/managedClusters', 'Microsoft.Network/publicIPAddresses', 'Microsoft.Network/networkSecurityGroups/securityRules', 'Microsoft.CognitiveServices/accounts']
          .map(t => ({ label: tx(rtOf(t).label), title: t, run: () => addResourceType(t) })),
        { label: 'Weitere …', select: D.resourceTypes.map(r => [r.type, tx(r.label)]), run: t => addResourceType(t) },
        { label: 'Alle Ressourcen', cls: 'alt', title: 'Tag-, Standort- oder Namensregeln für alles', run: () => { ensureRoot(); A().commit({ layout: true }); A().toast('Wähle jetzt eine allgemeine Prüfung'); } },
        { label: 'Assistent', cls: 'alt', run: () => PB_WIZ.open() },
        { label: 'Im Katalog suchen', cls: 'alt', run: () => PB_APP.switchMode('catalog') }
      ] });
      return out;
    }
    types.slice(0, 2).forEach(t => {
      const list = (D.checks[t] || []).filter(ch => !present.has(ch.label));
      if (list.length) out.push({ title: `${tx(present.size ? '+ Weitere' : '2 · Was prüfen?')} – ${tx((rtOf(t) || { label: t }).label)}`, items: list.map(ch => ({ label: tx(ch.label), run: () => addCheck(ch, t) })) });
    });
    const gen = D.genericChecks.filter(ch => !present.has(ch.label));
    if (gen.length) out.push({ title: types.length ? 'Allgemeine Prüfungen' : '2 · Was prüfen?', items: gen.map(ch => ({ label: tx(ch.label), cls: 'alt', run: () => addCheck(ch, null) })) });

    const act = [];
    if (!eff) ['Deny', 'Audit'].forEach(e => act.push({ label: `${tx('Effekt')}: ${e}`, cls: 'eff', title: tx(D.effects[e].desc), run: () => addEffect(e) }));
    else {
      if (!inc(eff.id, 'param').length && !['DenyAction', 'Manual'].includes(eff.data.effect)) act.push({ label: 'Effekt bei Zuweisung wählbar', run: () => paramEffect(eff) });
      if (eff.data.effect === 'Deny') act.push({ label: 'Erst nur melden (Audit)', cls: 'eff', run: () => addEffect('Audit') });
      if (eff.data.effect === 'Audit') act.push({ label: 'Blockieren (Deny)', cls: 'eff', run: () => addEffect('Deny') });
    }
    S().nodes.filter(n => n.type === 'condition' && isArrayOp(n.data.operator) && n.data.value && !inc(n.id, 'value').length)
      .slice(0, 2).forEach(n => act.push({ label: tx('Liste „{f}“ als Parameter', { f: n.data.field.split('/').pop() }), run: () => listToParam(n) }));
    if (types.length && D.modeFor(types) === 'All' && p.data.mode !== 'All') act.push({ label: 'Modus „All“ nötig (Untertyp ohne Tags/Standort)', cls: 'eff', run: () => { p.data.mode = 'All'; A().commit(); } });
    const usesTagLoc = S().nodes.some(n => n.type === 'condition' && /^(tags|location)/i.test(n.data.field || ''));
    if (usesTagLoc && p.data.mode === 'All' && D.modeFor(types) !== 'All') act.push({ label: 'Modus „Indexed“ (empfohlen für Tags/Standorte)', run: () => { p.data.mode = 'Indexed'; A().commit(); } });
    if (act.length) out.push({ title: eff ? 'Feinschliff' : '3 · Was soll passieren?', items: act });

    if (eff && ifIns.length && !res.issues.some(i => i.level === 'error'))
      out.push({ title: 'Fertig – exportieren', items: [
        { label: 'Portal-JSON kopieren', cls: 'done', run: () => A().copyCode('portal') },
        { label: 'Code ansehen', cls: 'done', run: () => A().showTab('code') },
        { label: '+ In Bibliothek', cls: 'done', run: () => document.querySelector('#btnToLib').click() }
      ] });
    return out;
  }

  let collapsed = false;
  function render() {
    const box = document.querySelector('#suggest'); if (!box) return;
    const el = A().el;
    const secs = compute();
    box.innerHTML = '';
    box.classList.toggle('hidden', !secs.length);
    box.append(el('div', { class: 'sg-head', onclick: () => { collapsed = !collapsed; render(); } }, el('b', { html: PB_ICON('bulb') + 'Vorschläge' }), el('span', null, collapsed ? '▸' : '▾')));
    if (collapsed) return;
    secs.forEach(s => box.append(el('div', { class: 'sg-sec' }, el('div', { class: 'sg-t' }, s.title),
      el('div', { class: 'sg-items' }, ...s.items.map(it => it.select
        ? el('select', { class: 'sg-sel', onchange: ev => ev.target.value && it.run(ev.target.value) }, el('option', { value: '' }, it.label), ...it.select.map(([v, l]) => el('option', { value: v }, l)))
        : el('button', { class: 'sg-b ' + (it.cls || ''), title: it.title || '', onclick: ev => { ev.stopPropagation(); it.run(); } }, it.label))))));
  }

  window.PB_SUG = { render, autofill, autoName, compute, addCheck };
})();
