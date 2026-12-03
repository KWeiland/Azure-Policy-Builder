/* Azure Policy Builder – UI / Canvas */
(function () {
  const D = PB_DATA, G = PB_GEN;
  const $ = s => document.querySelector(s);
  const PB_VERSION = '1.1.0';
  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'html') e.innerHTML = v;
      else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(k => k != null && e.append(k.nodeType ? k : document.createTextNode(k)));
    return e;
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignorieren */ } }
  };
  function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms || 2200); }
  function download(name, text) {
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: name });
    document.body.append(a); a.click(); a.remove();
  }
  const json = o => JSON.stringify(o, null, 2);
  function highlight(txt, lang) {
    let s = esc(txt);
    if (lang === 'json') return s.replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?\b)/g,
      (m, str, colon, b, n) => str ? (colon ? `<span class="k">${str}</span>${colon}` : `<span class="s">${str}</span>`) : b ? `<span class="b">${b}</span>` : `<span class="n">${n}</span>`);
    if (lang === 'bicep') return s.replace(/('(?:\\.|[^'\\])*')|(^|\n)(\s*\/\/[^\n]*)|\b(resource|targetScope|output|properties|name|string)\b/g,
      (m, str, nl, cm, kw) => str ? `<span class="s">${str}</span>` : cm ? `${nl}<span class="n">${cm}</span>` : `<span class="k">${kw}</span>`);
    if (lang === 'sh') return s.replace(/(^|\n)(#[^\n]*)/g, '$1<span class="n">$2</span>');
    return s;
  }

  // ======================= Knoten-Spezifikation =======================
  const LOGIC = 'logic', EFFECT = 'effect', PARAM = 'param';
  const isINE = e => e === 'AuditIfNotExists' || e === 'DeployIfNotExists';
  const SPEC = {
    policy: { title: 'Policy', kind: 'Definition', out: null, inputs: () => [
      { port: 'if', label: 'WENN (if)', multi: true, accepts: LOGIC },
      { port: 'then', label: 'DANN (then)', multi: false, accepts: EFFECT }] },
    resourceType: { title: 'Ressourcentyp', kind: 'Bedingung', out: LOGIC, inputs: () => [] },
    condition: { title: 'Bedingung', kind: 'Bedingung', out: LOGIC, inputs: () => [{ port: 'value', label: 'Wert ← Parameter', multi: false, accepts: PARAM }] },
    allOf: { title: 'UND', kind: 'allOf', out: LOGIC, inputs: () => [{ port: 'items', label: 'Alle müssen gelten', multi: true, accepts: LOGIC }] },
    anyOf: { title: 'ODER', kind: 'anyOf', out: LOGIC, inputs: () => [{ port: 'items', label: 'Eine muss gelten', multi: true, accepts: LOGIC }] },
    not: { title: 'NICHT', kind: 'not', out: LOGIC, inputs: () => [{ port: 'item', label: 'Umkehren', multi: false, accepts: LOGIC }] },
    effect: { title: 'Effekt', kind: 'Effekt', out: EFFECT, inputs: n => {
      const ins = [{ port: 'param', label: 'Effekt ← Parameter', multi: false, accepts: PARAM }];
      if (isINE(n.data.effect)) ins.push({ port: 'existence', label: 'Existenzbedingung', multi: true, accepts: LOGIC });
      return ins;
    } },
    parameter: { title: 'Parameter', kind: 'Parameter', out: PARAM, inputs: () => [] },
    raw: { title: 'JSON-Ausdruck', kind: 'Ausdruck', out: LOGIC, inputs: () => [] }
  };

  function defaultsFor(kind) {
    if (kind.startsWith('effect:')) {
      const eff = kind.split(':')[1];
      const d = { effect: eff };
      if (eff === 'Modify') { d.roleDefinitionIds = D.roles[1].id; d.operations = [{ operation: 'addOrReplace', field: "tags['Environment']", value: 'Production' }]; }
      if (eff === 'Append') d.appendItems = [{ field: 'Microsoft.Storage/storageAccounts/networkAcls.defaultAction', value: 'Deny' }];
      if (eff === 'AuditIfNotExists') { d.detailsType = 'Microsoft.Insights/diagnosticSettings'; }
      if (eff === 'DeployIfNotExists') { d.detailsType = 'Microsoft.Insights/diagnosticSettings'; d.roleDefinitionIds = D.roles[2].id + '\n' + D.roles[3].id; d.template = DINE_TEMPLATE; d.deployParams = '{\n  "resourceName": { "value": "[field(\'name\')]" }\n}'; }
      if (eff === 'DenyAction') d.cascadeRg = 'deny';
      return { type: 'effect', data: d };
    }
    switch (kind) {
      case 'resourceType': return { type: 'resourceType', data: { types: 'Microsoft.Storage/storageAccounts', negate: false } };
      case 'condition': return { type: 'condition', data: { source: 'field', field: '', operator: 'equals', valueType: 'string', value: '' } };
      case 'tagCondition': return { type: 'condition', data: { source: 'field', field: "tags['Environment']", operator: 'exists', valueType: 'boolean', value: 'false' } };
      case 'locationCondition': return { type: 'condition', data: { source: 'field', field: 'location', operator: 'notIn', valueType: 'array', value: 'westeurope, germanywestcentral' } };
      case 'raw': return { type: 'raw', data: { json: JSON.stringify({ count: { field: 'Microsoft.Network/networkSecurityGroups/securityRules[*]' }, greater: 0 }, null, 2) } };
      case 'parameter': return { type: 'parameter', data: { name: 'param' + (state.nodes.filter(n => n.type === 'parameter').length + 1), type: 'String', displayName: '', defaultValue: '' } };
      default: return { type: kind, data: {} };
    }
  }
  const DINE_TEMPLATE = JSON.stringify({
    $schema: 'https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#',
    contentVersion: '1.0.0.0',
    parameters: { resourceName: { type: 'string' } },
    resources: [{ type: 'Microsoft.Storage/storageAccounts/providers/diagnosticSettings', apiVersion: '2021-05-01-preview',
      name: "[concat(parameters('resourceName'), '/Microsoft.Insights/setByPolicy')]",
      properties: { workspaceId: '<log-analytics-workspace-resource-id>', metrics: [{ category: 'Transaction', enabled: true }] } }]
  }, null, 2);

  // ======================= Zustand =======================
  function emptyState() {
    return { nodes: [{ id: 'policy', type: 'policy', x: 700, y: 140, data: { name: 'my-custom-policy', displayName: tx('Meine Custom Policy'), description: '', category: 'General', version: '1.0.0', mode: 'All', _auto: true } }], edges: [] };
  }
  let state = store.get('pb.state', null) || emptyState();
  let library = store.get('pb.library', []);
  let initiative = store.get('pb.initiative', { name: 'my-initiative', displayName: 'Meine Initiative', description: '', category: 'General', version: '1.0.0', scopeType: 'managementGroup', scopeId: '', members: [] });
  let view = { x: 40, y: 40, z: 1 };
  let selected = null;
  let codeFmt = 'portal', iniFmt = 'rest';
  let lastResult = null;

  function normalize(s) {
    s.edges.forEach(e => { if (!e.id) e.id = uid(); });
    if (!s.nodes.some(n => n.type === 'policy')) s.nodes.unshift(emptyState().nodes[0]);
    return s;
  }
  normalize(state);
  const save = () => { store.set('pb.state', state); };

  // ======================= Canvas =======================
  const wrap = $('#canvasWrap'), canvas = $('#canvas'), nodesEl = $('#nodes'), edgeG = $('#edgeG'), dragEdge = $('#dragEdge');
  function applyView() { canvas.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.z})`; $('#zoomLbl').textContent = Math.round(view.z * 100) + '%'; wrap.style.backgroundPosition = `${view.x}px ${view.y}px`; wrap.style.backgroundSize = `${20 * view.z}px ${20 * view.z}px`; }
  function toCanvas(cx, cy) { const r = wrap.getBoundingClientRect(); return { x: (cx - r.left - view.x) / view.z, y: (cy - r.top - view.y) / view.z }; }
  const nodeById = id => state.nodes.find(n => n.id === id);

  function summary(n) {
    const d = n.data;
    switch (n.type) {
      case 'policy': return `<b>${esc(d.displayName)}</b><div class="muted">${esc(d.mode)} · ${esc(d.category)} · v${esc(d.version)}</div>`;
      case 'resourceType': {
        const t = G.splitList(d.types);
        return `${d.negate ? '<b>nicht</b> ' : ''}${t.map(x => `<code>${esc(x)}</code>`).join(' ') || '<span class="muted">kein Typ</span>'}`;
      }
      case 'condition': {
        const op = D.operators.find(o => o.op === d.operator);
        const p = incoming(n.id, 'value')[0];
        const val = p ? `<code>[${esc(p.data.name)}]</code>` : `<code>${esc(d.value === '' ? '""' : d.value)}</code>`;
        return `<code>${esc(d.field || '?')}</code><div>${esc(op ? op.label : d.operator)} ${val}</div>`;
      }
      case 'allOf': return '<span class="muted">alle Eingänge wahr</span>';
      case 'anyOf': return '<span class="muted">mind. ein Eingang wahr</span>';
      case 'not': return '<span class="muted">kehrt Eingang um</span>';
      case 'effect': {
        const p = incoming(n.id, 'param')[0];
        let s = `<div class="muted">${esc((D.effects[d.effect] || {}).desc || '')}</div>`;
        if (p) s += `<div>${tx('über Parameter')} <code>${esc(p.data.name)}</code></div>`;
        if (d.effect === 'Modify') s += (d.operations || []).map(o => `<div><code>${esc(o.operation)} ${esc(o.field)}</code></div>`).join('');
        if (isINE(d.effect)) s += `<div><code>${esc(d.detailsType || '?')}</code></div>`;
        return s;
      }
      case 'raw': return `<code>${esc(String(d.json || '').replace(/\s+/g, ' ').slice(0, 140))}</code>`;
      case 'parameter': return `<code>${esc(d.name)}</code> <span class="muted">${esc(d.type)}</span>${d.defaultValue !== '' && d.defaultValue != null ? `<div class="muted">Standard: ${esc(d.defaultValue)}</div>` : ''}`;
    }
    return '';
  }
  const incoming = (id, port) => state.edges.filter(e => e.to === id && e.toPort === port).map(e => nodeById(e.from)).filter(Boolean);

  function nodeTitle(n) {
    if (n.type === 'effect') return n.data.effect;
    if (n.type === 'parameter') return 'Parameter';
    return SPEC[n.type].title;
  }

  function renderNode(n) {
    const spec = SPEC[n.type];
    const errIds = new Set((lastResult ? lastResult.issues : []).filter(i => i.level === 'error' && i.nodeId).map(i => i.nodeId));
    const div = el('div', { class: `node type-${n.type}${selected === n.id ? ' selected' : ''}${errIds.has(n.id) ? ' has-err' : ''}`, 'data-id': n.id });
    if (n.type === 'effect') div.style.setProperty('--c', (D.effects[n.data.effect] || {}).color || '#555');
    div.style.left = n.x + 'px'; div.style.top = n.y + 'px';
    const head = el('div', { class: 'nhead' }, el('span', null, nodeTitle(n)), el('span', { class: 'kind' }, spec.kind));
    if (n.type !== 'policy') head.append(el('button', { class: 'ndel', title: 'Löschen', onclick: ev => { ev.stopPropagation(); removeNode(n.id); } }, '×'));
    div.append(head);
    if (spec.out) div.append(el('div', { class: 'out-anchor' }, el('div', { class: 'port out', 'data-node': n.id, 'data-kind': spec.out, title: 'Ziehen zum Verbinden' })));
    const ins = spec.inputs(n);
    if (ins.length) {
      const pin = el('div', { class: 'ports-in' });
      ins.forEach(i => pin.append(el('div', { class: 'port-row' }, el('div', { class: 'port in', 'data-node': n.id, 'data-port': i.port, 'data-accepts': i.accepts, title: i.multi ? 'Mehrere Eingänge möglich' : 'Ein Eingang' }), i.label + (i.multi ? ' ⋯' : ''))));
      div.append(pin);
    }
    div.append(el('div', { class: 'nbody', html: summary(n) }));
    return div;
  }

  function render() {
    nodesEl.innerHTML = '';
    state.nodes.forEach(n => nodesEl.append(renderNode(n)));
    renderEdges();
  }
  function refreshNode(n) {
    const old = nodesEl.querySelector(`.node[data-id="${n.id}"]`);
    const fresh = renderNode(n);
    if (old) old.replaceWith(fresh); else nodesEl.append(fresh);
    // Nachbarn mit Zusammenfassungen, die von diesem Knoten abhängen
    state.edges.filter(e => e.from === n.id).forEach(e => { const t = nodeById(e.to); const o = nodesEl.querySelector(`.node[data-id="${t.id}"]`); if (o) o.replaceWith(renderNode(t)); });
    renderEdges();
  }

  function portPos(nodeId, port) {
    const sel = port ? `.node[data-id="${nodeId}"] .port.in[data-port="${port}"]` : `.node[data-id="${nodeId}"] .port.out`;
    const p = nodesEl.querySelector(sel);
    if (!p) return null;
    const r = p.getBoundingClientRect();
    return toCanvas(r.left + r.width / 2, r.top + r.height / 2);
  }
  const curve = (a, b) => { const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5); return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x - 4},${b.y}`; };
  function renderEdges() {
    edgeG.innerHTML = '';
    state.edges.forEach(e => {
      const a = portPos(e.from), b = portPos(e.to, e.toPort);
      if (!a || !b) return;
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'edge-g' + ((e.toPort === 'param' || e.toPort === 'value') ? ' param' : ''));
      const d = curve(a, b);
      g.innerHTML = `<path class="edge" d="${d}"/><path class="edge-hit" d="${d}"><title>Klicken zum Trennen</title></path>`;
      g.querySelector('.edge-hit').addEventListener('click', () => { state.edges = state.edges.filter(x => x !== e); changed(); render(); toast('Verbindung entfernt'); });
      edgeG.append(g);
    });
  }

  // --- Verbinden ---
  let connect = null;
  nodesEl.addEventListener('pointerdown', ev => {
    const port = ev.target.closest('.port.out');
    if (port) {
      ev.stopPropagation(); ev.preventDefault();
      connect = { from: port.dataset.node, kind: port.dataset.kind, start: portPos(port.dataset.node) };
      nodesEl.querySelectorAll(`.port.in[data-accepts="${connect.kind}"]`).forEach(p => { if (p.dataset.node !== connect.from) p.classList.add('ok'); });
      return;
    }
    const inPort = ev.target.closest('.port.in');
    if (inPort) { // vorhandene Verbindung vom Eingang abziehen
      ev.stopPropagation(); ev.preventDefault();
      const e = [...state.edges].reverse().find(x => x.to === inPort.dataset.node && x.toPort === inPort.dataset.port);
      if (e) {
        state.edges = state.edges.filter(x => x !== e); renderEdges();
        const src = nodeById(e.from);
        connect = { from: e.from, kind: SPEC[src.type].out, start: portPos(e.from) };
        nodesEl.querySelectorAll(`.port.in[data-accepts="${connect.kind}"]`).forEach(p => { if (p.dataset.node !== connect.from) p.classList.add('ok'); });
      }
      return;
    }
    const head = ev.target.closest('.nhead');
    const nodeDiv = ev.target.closest('.node');
    if (nodeDiv) { ev.stopPropagation(); select(nodeDiv.dataset.id); }
    if (head && !ev.target.closest('.ndel')) {
      const n = nodeById(nodeDiv.dataset.id); const st = { x: ev.clientX, y: ev.clientY, nx: n.x, ny: n.y };
      const mv = e2 => { n.x = Math.round(st.nx + (e2.clientX - st.x) / view.z); n.y = Math.round(st.ny + (e2.clientY - st.y) / view.z); nodeDiv.style.left = n.x + 'px'; nodeDiv.style.top = n.y + 'px'; renderEdges(); };
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); save(); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
    }
  });
  window.addEventListener('pointermove', ev => {
    if (!connect) return;
    const p = toCanvas(ev.clientX, ev.clientY);
    dragEdge.setAttribute('d', curve(connect.start, p));
  });
  window.addEventListener('pointerup', ev => {
    if (!connect) return;
    const target = document.elementFromPoint(ev.clientX, ev.clientY);
    const inPort = target && target.closest('.port.in');
    if (inPort && inPort.dataset.accepts === connect.kind && inPort.dataset.node !== connect.from) addEdge(connect.from, inPort.dataset.node, inPort.dataset.port);
    else if (inPort) toast('Dieser Eingang passt nicht zu diesem Ausgang');
    connect = null; dragEdge.setAttribute('d', '');
    nodesEl.querySelectorAll('.port.ok').forEach(p => p.classList.remove('ok'));
    render(); changed();
  });

  function addEdge(from, to, toPort) {
    const tn = nodeById(to);
    const inp = SPEC[tn.type].inputs(tn).find(i => i.port === toPort);
    if (createsCycle(from, to)) { toast('Zirkuläre Verbindung nicht erlaubt'); return; }
    if (!inp.multi) state.edges = state.edges.filter(e => !(e.to === to && e.toPort === toPort));
    // Ein Logik-Ausgang hängt nur an einem Ziel (Baumstruktur)
    const fromNode = nodeById(from);
    if (fromNode.type !== 'parameter') state.edges = state.edges.filter(e => e.from !== from);
    if (state.edges.some(e => e.from === from && e.to === to && e.toPort === toPort)) return;
    state.edges.push({ id: uid(), from, to, toPort });
  }
  function createsCycle(from, to) {
    // Ist "from" von "to" aus über Eingänge erreichbar? -> to hängt bereits stromaufwärts von from
    const stack = [from], seen = new Set();
    while (stack.length) {
      const cur = stack.pop(); if (cur === to) return true;
      if (seen.has(cur)) continue; seen.add(cur);
      state.edges.filter(e => e.to === cur).forEach(e => stack.push(e.from));
    }
    return false;
  }
  function removeNode(id) {
    const n = nodeById(id); if (!n || n.type === 'policy') return;
    state.nodes = state.nodes.filter(x => x.id !== id);
    state.edges = state.edges.filter(e => e.from !== id && e.to !== id);
    if (selected === id) selected = null;
    render(); changed(); renderProps();
  }

  // --- Pan & Zoom ---
  wrap.addEventListener('pointerdown', ev => {
    if (ev.target.closest('.node') || ev.target.closest('.canvas-tools') || ev.target.closest('.edge-hit')) return;
    select(null);
    const st = { x: ev.clientX, y: ev.clientY, vx: view.x, vy: view.y };
    wrap.classList.add('panning');
    const mv = e2 => { view.x = st.vx + e2.clientX - st.x; view.y = st.vy + e2.clientY - st.y; applyView(); };
    const up = () => { wrap.classList.remove('panning'); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  });
  wrap.addEventListener('wheel', ev => {
    ev.preventDefault();
    zoomAt(view.z * (ev.deltaY < 0 ? 1.1 : 1 / 1.1), ev.clientX, ev.clientY);
  }, { passive: false });
  function zoomAt(z, cx, cy) {
    z = Math.min(2, Math.max(0.3, z));
    const r = wrap.getBoundingClientRect();
    if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    const p = toCanvas(cx, cy);
    view.z = z; view.x = cx - r.left - p.x * z; view.y = cy - r.top - p.y * z; applyView();
  }
  function fit() {
    if (!state.nodes.length) return;
    const xs = state.nodes.map(n => n.x), ys = state.nodes.map(n => n.y);
    const minX = Math.min(...xs) - 40, minY = Math.min(...ys) - 40, maxX = Math.max(...xs) + 300, maxY = Math.max(...ys) + 220;
    const r = wrap.getBoundingClientRect();
    const sg = $('#suggest'); const off = sg && !sg.classList.contains('hidden') && r.width > 900 ? sg.offsetWidth + 20 : 0; // Platz für Vorschläge
    const w = r.width - off;
    const z = Math.min(1.1, Math.max(0.3, Math.min(w / (maxX - minX), r.height / (maxY - minY))));
    view.z = z; view.x = off + (w - (maxX - minX) * z) / 2 - minX * z; view.y = (r.height - (maxY - minY) * z) / 2 - minY * z; applyView();
  }
  $('#zoomIn').onclick = () => zoomAt(view.z * 1.2);
  $('#zoomOut').onclick = () => zoomAt(view.z / 1.2);
  $('#zoomFit').onclick = fit;

  // --- Palette ---
  const effPal = $('#effectPalette');
  Object.entries(D.effects).forEach(([k, v]) => effPal.append(el('div', { class: 'pitem', 'data-add': 'effect:' + k, draggable: 'true', style: `--c:${v.color}`, title: v.desc }, k)));
  function addFromPalette(kind, pos) {
    const def = defaultsFor(kind);
    if (!pos) { const r = wrap.getBoundingClientRect(); pos = toCanvas(r.left + r.width / 2 - 115 + (Math.random() * 60 - 30), r.top + r.height / 2 - 60 + (Math.random() * 60 - 30)); }
    const n = { id: uid(), type: def.type, x: Math.round(pos.x), y: Math.round(pos.y), data: def.data };
    state.nodes.push(n);
    const policy = state.nodes.find(x => x.type === 'policy');
    if (n.type === 'effect' && !incoming(policy.id, 'then').length) { addEdge(n.id, policy.id, 'then'); toast('Effekt automatisch mit „DANN“ verbunden'); }
    render(); changed(); select(n.id);
  }
  document.querySelectorAll('.palette').forEach(p => {
    p.addEventListener('click', ev => { const it = ev.target.closest('.pitem'); if (it) addFromPalette(it.dataset.add); });
    p.addEventListener('dragstart', ev => { const it = ev.target.closest('.pitem'); if (it) ev.dataTransfer.setData('text/pb', it.dataset.add); });
  });
  wrap.addEventListener('dragover', ev => ev.preventDefault());
  wrap.addEventListener('drop', ev => { ev.preventDefault(); const k = ev.dataTransfer.getData('text/pb'); if (k) { const p = toCanvas(ev.clientX, ev.clientY); addFromPalette(k, { x: p.x - 20, y: p.y - 15 }); } });

  // --- Tastatur ---
  document.addEventListener('keydown', ev => {
    if (ev.target.closest('input, textarea, select')) return;
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && selected) { ev.preventDefault(); removeNode(selected); }
    if (ev.key === 'Escape') select(null);
  });

  // --- Auto-Layout ---
  function layout() {
    const policy = state.nodes.find(n => n.type === 'policy');
    const depth = {}; const order = [];
    const visit = (id, d) => {
      if (depth[id] !== undefined && depth[id] >= d) return;
      depth[id] = d; if (!order.includes(id)) order.push(id);
      const n = nodeById(id);
      SPEC[n.type].inputs(n).forEach(i => incoming(id, i.port).forEach(s => visit(s.id, d + 1)));
    };
    visit(policy.id, 0);
    const cols = {};
    order.forEach(id => { (cols[depth[id]] = cols[depth[id]] || []).push(id); });
    const maxD = Math.max(...Object.keys(cols).map(Number));
    Object.entries(cols).forEach(([d, ids]) => {
      let y = 40;
      ids.forEach(id => { const n = nodeById(id); n.x = (maxD - d) * 290 + 40; n.y = y; const h = nodesEl.querySelector(`.node[data-id="${id}"]`); y += (h ? h.offsetHeight : 120) + 30; });
    });
    let y = 40; const loose = state.nodes.filter(n => depth[n.id] === undefined);
    loose.forEach(n => { n.x = (maxD + 1) * 290 + 80; n.y = y; y += 150; });
    render(); fit(); save();
  }
  $('#btnLayout').onclick = layout;

  // ======================= Eigenschaften =======================
  function select(id) {
    selected = id;
    nodesEl.querySelectorAll('.node').forEach(d => d.classList.toggle('selected', d.dataset.id === id));
    renderProps();
    if (id) showTab('props');
  }
  function showTab(t) {
    document.querySelectorAll('#policyView .tab').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
    document.querySelectorAll('#policyView .tabpane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + t));
  }
  document.querySelectorAll('#policyView .tab').forEach(b => b.onclick = () => showTab(b.dataset.tab));

  function bind(n, key, opts) {
    opts = opts || {};
    return ev => {
      const t = ev.target;
      n.data[key] = t.type === 'checkbox' ? t.checked : t.value;
      if (n.type === 'policy' && ['displayName', 'name', 'description', 'category'].includes(key)) n.data._auto = false;
      if (opts.rerender) renderProps();
      refreshNode(n); changed();
    };
  }
  function F(label, control, sub) { return el('div', { class: 'field' }, el('label', null, label, sub ? el('span', { class: 'sub' }, ' – ' + sub) : null), control); }
  function inp(n, key, attrs) { return el('input', Object.assign({ value: n.data[key] == null ? '' : n.data[key], oninput: bind(n, key) }, attrs || {})); }
  function ta(n, key, attrs) { const t = el('textarea', Object.assign({ oninput: bind(n, key) }, attrs || {})); t.value = n.data[key] || ''; return t; }
  function sel(n, key, options, opts) {
    const s = el('select', { onchange: bind(n, key, opts) });
    options.forEach(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; s.append(el('option', { value: v, selected: String(n.data[key] || '') === String(v) }, l)); });
    return s;
  }
  function chk(n, key, label, opts) { return el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: !!n.data[key], onchange: bind(n, key, opts) }), label); }
  function datalist(id, values) { const dl = el('datalist', { id }); values.forEach(v => dl.append(el('option', { value: v }))); return dl; }

  function allAliases() {
    const usedTypes = new Set(state.nodes.filter(n => n.type === 'resourceType').flatMap(n => G.splitList(n.data.types)));
    const first = [], rest = [];
    D.resourceTypes.forEach(rt => rt.aliases.forEach(a => (usedTypes.has(rt.type) ? first : rest).push(D.aliasFor(rt, a))));
    return [...first, ...D.genericFields, ...rest];
  }

  const exprList = () => [...state.nodes.filter(x => x.type === 'parameter').map(p => `[parameters('${p.data.name}')]`), ...D.fieldExpressions, ...D.expressions];
  // Klickbare Vorschläge
  function chips(title, items) {
    items = (items || []).filter(Boolean);
    if (!items.length) return null;
    return el('div', { class: 'chips' }, el('div', { class: 'chips-t' }, title),
      ...items.map(it => el('button', { class: 'chip-b ' + (it.cls || ''), title: it.title || 'Übernehmen', onclick: ev => { ev.preventDefault(); it.on(); } }, it.label)));
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function uniqueParamName(base) {
    let name = base, i = 2;
    while (state.nodes.some(x => x.type === 'parameter' && x.data.name === name)) name = base + i++;
    return name;
  }

  function renderValueSection(pane, n, opObj, pIn) {
    const d = n.data;
    const field = String(d.field || '').trim();
    const hint = D.valueHints.find(h => h.match.test(field));
    const params = state.nodes.filter(x => x.type === 'parameter');
    const refresh = () => { renderProps(); refreshNode(n); changed(); };

    if (pIn) {
      pane.append(el('div', { class: 'desc', html: tx('Wert kommt aus Parameter {p} → {r}. Der Wert wird bei der Zuweisung festgelegt.', { p: `<code>${esc(pIn.data.name)}</code>`, r: `<code>[parameters('${esc(pIn.data.name)}')]</code>` }) }),
        el('button', { class: 'small', onclick: () => { state.edges = state.edges.filter(e => !(e.to === n.id && e.toPort === 'value')); render(); refresh(); } }, 'Parameter-Verbindung lösen'),
        el('button', { class: 'small', style: 'margin-left:6px', onclick: () => select(pIn.id) }, 'Parameter bearbeiten'));
      return;
    }
    if (opObj.bool) {
      pane.append(F('Wert', sel(n, 'value', [['true', 'true – Feld existiert'], ['false', 'false – Feld fehlt']])));
      return;
    }

    const setValue = (v, type) => {
      if (opObj.array) { const cur = G.splitList(d.value); if (!cur.includes(v)) cur.push(v); d.value = cur.join(', '); }
      else { d.value = v; if (type) d.valueType = type; }
      refresh();
    };
    const connectParam = p => { addEdge(p.id, n.id, 'value'); render(); refresh(); toast(tx('Parameter „{p}“ verbunden', { p: p.data.name })); };
    const newParam = () => {
      const last = (field.split(/[\/.\[\]']/).filter(Boolean).pop() || 'value').replace(/[^A-Za-z0-9]/g, '');
      let spec = hint && hint.param ? Object.assign({}, hint.param, { displayName: tx(hint.param.displayName) }) : { type: 'String', name: last, displayName: cap(last) };
      if (!opObj.array && spec.type === 'Array') spec = hint.param.single ? Object.assign({}, hint.param.single, { displayName: tx(hint.param.single.displayName) }) : Object.assign(spec, { type: 'String', name: last });
      if (opObj.array && spec.type !== 'Array') spec = Object.assign(spec, { type: 'Array', name: 'listOf' + cap(spec.name), displayName: spec.displayName + ' ' + tx('(Liste)') });
      delete spec.single;
      const p = { id: uid(), type: 'parameter', x: n.x - 270, y: n.y + 30, data: Object.assign({ description: '', defaultValue: d.value || '' }, spec, { name: uniqueParamName(spec.name) }) };
      state.nodes.push(p); addEdge(p.id, n.id, 'value'); render(); refresh();
      toast(tx('Parameter „{p}“ angelegt und verbunden', { p: p.data.name }));
    };

    const typical = hint ? (hint.values || D.resourceTypes.map(r => r.type)) : [];
    const exprs = [...((hint && hint.exprs) || []), ...D.expressions.filter(e => !(hint && hint.exprs || []).includes(e)).slice(0, hint ? 3 : 6)];
    pane.append(
      opObj.array ? null : F('Werttyp', sel(n, 'valueType', [['string', 'Text'], ['number', 'Zahl'], ['boolean', 'Boolean (true/false)'], ['json', 'JSON']])),
      F('Wert', opObj.array ? ta(n, 'value', { rows: 3, list: 'dlExpr' }) : inp(n, 'value', { list: 'dlExpr' }), opObj.array ? 'Liste: Komma oder Zeile' : 'Text oder Ausdruck'),
      datalist('dlExpr', [...params.map(p => `[parameters('${p.data.name}')]`), ...typical, ...exprs]),
      chips('Parameter (bei Zuweisung festlegen)', [
        ...params.map(p => ({ label: `[parameters('${p.data.name}')]`, cls: 'param', title: tx('Parameter „{p}“ ({t}) verbinden', { p: p.data.name, t: p.data.type }), on: () => connectParam(p) })),
        { label: tx('+ neuer Parameter') + (hint && hint.param ? ` „${(opObj.array || !hint.param.single) ? hint.param.name : hint.param.single.name}“` : ''), cls: 'new', title: 'Parameter anlegen und verbinden', on: newParam }
      ]),
      chips(opObj.array ? 'Typische Werte (zur Liste hinzufügen)' : 'Typische Werte', typical.map(v => ({ label: v, on: () => setValue(v, hint && hint.bool ? 'boolean' : (typeof v === 'string' ? 'string' : undefined)) }))),
      opObj.array ? null : chips('Ausdrücke', exprs.map(v => ({ label: v, cls: 'expr', on: () => setValue(v, 'string') })))
    );
    if (/like|match/i.test(d.operator)) patternTools(pane, n);
  }

  // Muster testen + Baukasten für like/match-Bedingungen
  function patternTools(pane, n) {
    const d = n.data;
    const res = el('div', { class: 'patb-res' });
    const upd = v => {
      if (!v) { res.textContent = ''; res.className = 'patb-res'; return; }
      const ok = PB_PAT.testOperator(d.operator, v, d.value || '');
      res.className = 'patb-res ' + (ok ? 'ok' : 'bad');
      res.textContent = ok ? tx('Bedingung trifft auf „{v}“ zu', { v }) : tx('Bedingung trifft auf „{v}“ nicht zu', { v });
    };
    const t = el('input', { placeholder: 'Beispielnamen testen …', value: n._test || '', oninput: ev => { n._test = ev.target.value; upd(ev.target.value); } });
    pane.append(el('div', { class: 'desc', html: /like/i.test(d.operator) ? '<b>like</b>: <code>*</code> = beliebig viele Zeichen (max. ein *). Groß/Klein egal.' : '<b>match</b>: <code>#</code> = Ziffer, <code>?</code> = Buchstabe, <code>.</code> = beliebiges Zeichen. Länge muss exakt passen.' }),
      F('Testen', t), res,
      el('button', { class: 'primary', style: 'margin-top:8px', onclick: () => openPatternBuilder(n), html: PB_ICON('puzzle') + 'Muster-Baukasten öffnen' }));
    upd(n._test);
  }
  function openPatternBuilder(n) {
    const spec = { ci: true, segments: [{ kind: 'text', value: '' }, { kind: 'rest', value: '' }] };
    const box = el('div');
    box.append(el('p', { class: 'hint' }, 'Setze das Schema aus Bausteinen zusammen. Der Baukasten erzeugt passende Azure-Bedingungen (match/like) – auch mehrere, wenn du Auswahlwerte nutzt.'));
    const b = el('div'); box.append(b); PB_PAT.builder(b, spec);
    openModal('Muster-Baukasten', box, [['Abbrechen', null], ['Übernehmen', () => {
      const d = n.data;
      const negate = /^not/.test(d.operator);
      const field = d.source === 'field' && d.field && !/^\[/.test(d.field) ? d.field : 'name';
      const conds = PB_PAT.conditions(spec, field, negate);
      if (!conds.length) { alert('Bitte erst ein Muster anlegen.'); return false; }
      state.edges = state.edges.filter(e => !(e.to === n.id && e.toPort === 'value'));
      if (conds.length === 1) Object.assign(d, conds[0]);
      else {
        const l = { id: uid(), type: negate ? 'allOf' : 'anyOf', x: n.x, y: n.y, data: {} };
        state.nodes.push(l);
        state.edges.forEach(e => { if (e.from === n.id) e.from = l.id; });
        conds.forEach((c, i) => { const cn = { id: uid(), type: 'condition', x: n.x - 280, y: n.y + i * 150, data: c }; state.nodes.push(cn); state.edges.push({ id: uid(), from: cn.id, to: l.id, toPort: 'items' }); });
        state.nodes = state.nodes.filter(x => x !== n);
        selected = l.id;
        toast(tx('{n} Bedingungen erzeugt ({op})', { n: conds.length, op: tx(negate ? 'UND' : 'ODER') }));
      }
      render(); changed(); renderProps();
    }, 'primary']]);
  }

  function renderProps() {
    const pane = $('#tab-props'); pane.innerHTML = '';
    if (!pane._ap) { pane._ap = pane.append.bind(pane); pane.append = (...xs) => pane._ap(...xs.filter(x => x != null)); }
    const n = selected && nodeById(selected);
    if (!n) {
      pane.append(el('div', { class: 'desc', html: tx("<b>So funktioniert's</b><br>1. Bausteine links per Klick oder Drag & Drop auf die Fläche holen.<br>2. Den farbigen Ausgang (●, rechts oben an jeder Kachel) auf einen passenden Eingang (○) ziehen.<br>3. Bedingungen → <b>WENN</b>, Effekt → <b>DANN</b> der Policy-Kachel.<br>4. Parameter (lila) an „Wert ← Parameter“ oder „Effekt ← Parameter“ hängen.<br>5. Unter <b>Code</b> das Ergebnis kopieren oder herunterladen.<br><br>Kachel anklicken, um sie zu bearbeiten.") }));
      return;
    }
    const spec = SPEC[n.type];
    const head = el('div', { class: 'props-head' }, el('span', { class: 'chip', style: `--c:${n.type === 'effect' ? D.effects[n.data.effect].color : ''}` }, spec.kind), el('h3', null, nodeTitle(n)));
    head.querySelector('.chip').classList.add('t-' + (['allOf', 'anyOf', 'not'].includes(n.type) ? 'logic' : n.type));
    pane.append(head);
    const d = n.data;

    if (n.type === 'policy') {
      pane.append(
        F('Anzeigename', inp(n, 'displayName')),
        F('Name (ID)', inp(n, 'name', { placeholder: 'z. B. storage-require-https' }), 'ohne Leerzeichen'),
        F('Beschreibung', ta(n, 'description')),
        F('Kategorie', inp(n, 'category', { list: 'dlCat' })), datalist('dlCat', D.categories),
        el('div', { class: 'row' }, F('Version', inp(n, 'version')), F('Modus', sel(n, 'mode', ['All', 'Indexed', 'Microsoft.Kubernetes.Data', 'Microsoft.KeyVault.Data', 'Microsoft.Network.Data']))),
        el('div', { class: 'desc', html: tx('<b>All</b>: alle Ressourcen inkl. Ressourcengruppen/Abos. <b>Indexed</b>: nur Ressourcen mit Tags & Standort – empfohlen für Tag-/Standort-Policies.') })
      );
    }
    if (n.type === 'resourceType') {
      const pick = el('select', { onchange: ev => { if (!ev.target.value) return; const cur = G.splitList(d.types); if (!cur.includes(ev.target.value)) cur.push(ev.target.value); d.types = cur.join('\n'); renderProps(); refreshNode(n); changed(); } },
        el('option', { value: '' }, '+ Typ aus Liste hinzufügen …'), ...D.resourceTypes.map(rt => el('option', { value: rt.type }, `${tx(rt.label)} – ${rt.type}`)));
      pane.append(
        F('Ressourcentypen', ta(n, 'types', { rows: 3 }), 'einer pro Zeile; mehrere → „in“'), pick, el('br'), el('br'),
        chk(n, 'negate', 'Umkehren (alle Typen AUSSER diesen)'),
        el('div', { class: 'desc', html: 'Erzeugt <code>{"field":"type","equals":…}</code> bzw. <code>in</code>.' })
      );
    }
    if (n.type === 'condition') {
      const pIn = incoming(n.id, 'value')[0];
      const opObj = D.operators.find(o => o.op === d.operator) || {};
      const aliasPick = el('select', { onchange: ev => { if (ev.target.value) { d.field = ev.target.value; const why = PB_SUG.autofill(n); if (why) toast('Vorschlag übernommen: ' + why); renderProps(); refreshNode(n); changed(); } } },
        el('option', { value: '' }, '… oder Alias auswählen'),
        ...D.resourceTypes.filter(rt => rt.aliases.length).map(rt => { const g = el('optgroup', { label: tx(rt.label) }); rt.aliases.forEach(a => g.append(el('option', { value: D.aliasFor(rt, a) }, a))); return g; }),
        (() => { const g = el('optgroup', { label: 'Allgemein' }); D.genericFields.forEach(f => g.append(el('option', { value: f }, f))); return g; })());
      const fieldIn = inp(n, 'field', { list: 'dlAlias', placeholder: d.source === 'value' ? "[resourceGroup().location]" : 'z. B. location oder Alias' });
      fieldIn.addEventListener('change', () => {
        const why = PB_SUG.autofill(n);
        if (why) { toast('Vorschlag übernommen: ' + why + ' – bei Bedarf anpassen'); refreshNode(n); changed(); }
        renderProps();
      });
      const setField = v => { d.field = v; const why = PB_SUG.autofill(n); if (why) toast('Vorschlag übernommen: ' + why); renderProps(); refreshNode(n); changed(); };
      const params = state.nodes.filter(x => x.type === 'parameter' && x.data.type === 'String' && !/effect/i.test(x.data.name) && !/\b(Audit|Deny|Disabled)\b/.test(x.data.allowedValues || ''));
      const fieldExprs = d.source === 'value' ? D.expressions : D.fieldExpressions;
      pane.append(
        F('Linke Seite', sel(n, 'source', [['field', 'Feld (field)'], ['value', 'Ausdruck (value)']], { rerender: true })),
        F(d.source === 'value' ? 'Ausdruck' : 'Feld / Alias', fieldIn),
        datalist('dlAlias', allAliases()),
        d.source === 'value' ? null : aliasPick,
        chips('Schnellauswahl', d.source === 'value' ? [] : ['location', 'type', 'name', "tags['Environment']"].map(v => ({ label: v, title: 'Feld setzen', on: () => setField(v) }))),
        chips('Ausdrücke', [
          ...fieldExprs.map(v => ({ label: v, cls: 'expr', on: () => setField(v) })),
          ...params.map(p => ({ label: d.source === 'value' ? `[parameters('${p.data.name}')]` : `[concat('tags[', parameters('${p.data.name}'), ']')]`, cls: 'param', title: tx('Ausdruck mit Parameter') + ' ' + p.data.name, on: () => setField(d.source === 'value' ? `[parameters('${p.data.name}')]` : `[concat('tags[', parameters('${p.data.name}'), ']')]`) }))
        ]),
        F('Operator', sel(n, 'operator', D.operators.map(o => [o.op, `${o.op} – ${tx(o.label)}`]), { rerender: true }))
      );
      renderValueSection(pane, n, opObj, pIn);
    }
    if (['allOf', 'anyOf', 'not'].includes(n.type)) {
      pane.append(el('div', { class: 'desc', html: { allOf: 'Alle verbundenen Bedingungen müssen zutreffen (logisches UND).', anyOf: 'Mindestens eine verbundene Bedingung muss zutreffen (logisches ODER).', not: 'Kehrt die verbundene Bedingung um.' }[n.type] }),
        F('In ODER/UND umwandeln', sel(n, '_conv', [['', '—'], ['allOf', 'UND (allOf)'], ['anyOf', 'ODER (anyOf)'], ['not', 'NICHT (not)']])));
      pane.querySelector('select').onchange = ev => {
        const v = ev.target.value; delete n.data._conv; if (!v || v === n.type) return;
        if (v === 'not') { const ins = state.edges.filter(e => e.to === n.id); ins.slice(1).forEach(e => state.edges.splice(state.edges.indexOf(e), 1)); }
        state.edges.filter(e => e.to === n.id).forEach(e => e.toPort = v === 'not' ? 'item' : 'items');
        n.type = v; render(); renderProps(); changed();
      };
    }
    if (n.type === 'effect') renderEffectProps(pane, n);
    if (n.type === 'raw') renderRawProps(pane, n);
    if (n.type === 'parameter') {
      pane.append(
        el('div', { class: 'row' }, F('Name', inp(n, 'name')), F('Typ', sel(n, 'type', ['String', 'Array', 'Integer', 'Boolean', 'Object', 'Float']))),
        F('Anzeigename', inp(n, 'displayName')),
        F('Beschreibung', inp(n, 'description')),
        F('Standardwert', inp(n, 'defaultValue'), d.type === 'Array' ? 'Liste mit Komma' : ''),
        F('Erlaubte Werte', inp(n, 'allowedValues', { placeholder: 'z. B. Audit, Deny, Disabled' }), 'optional, mit Komma'),
        F('strongType', inp(n, 'strongType', { list: 'dlStrong', placeholder: 'z. B. location' }), 'Auswahlhilfe im Portal'),
        datalist('dlStrong', ['location', 'resourceTypes', 'existingResourceGroups', 'omsWorkspace', 'Microsoft.Network/virtualNetworks', 'Microsoft.Storage/storageAccounts', 'Microsoft.KeyVault/vaults']),
        chk(n, 'assignPermissions', 'assignPermissions (Rollen bei Zuweisung auf diese Ressource)'),
        el('div', { class: 'desc', html: tx('Referenz: {r} – du kannst das auch direkt in Feldern verwenden.', { r: `<code>[parameters('${esc(d.name)}')]</code>` }) })
      );
    }
    pane.append(el('hr'));
    if (n.type !== 'policy') pane.append(el('button', { class: 'danger', onclick: () => removeNode(n.id) }, 'Kachel löschen'));
  }

  // JSON-Ausdruck: Vorlagen und Klartext-Erklärung
  let showExplain = true;
  function renderRawProps(pane, n) {
    const d = n.data;
    const groups = {};
    PB_EXPLAIN.templates.forEach((t, i) => (groups[t.group] = groups[t.group] || []).push([t, i]));
    const pick = el('select', { onchange: ev => {
      const t = PB_EXPLAIN.templates[ev.target.value]; if (!t) return;
      if (d.json && d.json.trim() && !confirm('Aktuellen Ausdruck durch die Vorlage ersetzen?')) { ev.target.value = ''; return; }
      d.json = JSON.stringify(t.json, null, 2); d._tpl = ev.target.value; renderProps(); refreshNode(n); changed();
    } }, el('option', { value: '' }, 'Vorlage wählen …'),
      ...Object.entries(groups).map(([g, list]) => { const og = el('optgroup', { label: tx(g) }); list.forEach(([t, i]) => og.append(el('option', { value: i, selected: String(d._tpl) === String(i) }, tx(t.title)))); return og; }));
    const tpl = d._tpl !== undefined && PB_EXPLAIN.templates[d._tpl];
    const out = el('div', { class: 'raw-explain' });
    const upd = () => {
      if (!showExplain) { out.innerHTML = ''; return; }
      try { out.innerHTML = '<div class="raw-ex-h">' + tx('So liest Azure diesen Ausdruck') + '</div>' + PB_EXPLAIN.expression(JSON.parse(d.json || 'null'), (lastResult && lastResult.props && lastResult.props.parameters) || {}); }
      catch (e) { out.innerHTML = `<div class="patb-res bad">${tx('Kein gültiges JSON')}: ${esc(e.message)}</div>`; }
    };
    const area = ta(n, 'json', { rows: 14, spellcheck: 'false' });
    area.addEventListener('input', () => { delete d._tpl; upd(); });
    pane.append(
      el('div', { class: 'desc', html: tx('Beliebiger Policy-Ausdruck als JSON – z. B. <code>count</code>, Funktionen wie <code>length()</code> oder <code>current()</code>. Wird 1:1 übernommen.') }),
      F('Vorlage', pick),
      tpl ? el('div', { class: 'desc tpl-desc', html: tx(tpl.desc) }) : null,
      F('JSON', area),
      el('label', { class: 'check', style: 'margin-bottom:8px' }, el('input', { type: 'checkbox', checked: showExplain, onchange: ev => { showExplain = ev.target.checked; upd(); } }), 'Erklärung anzeigen'),
      out,
      el('button', { class: 'small', onclick: () => { try { d.json = JSON.stringify(JSON.parse(d.json), null, 2); renderProps(); } catch (e) { toast('Kein gültiges JSON'); } } }, 'JSON formatieren'));
    upd();
  }

  function listEditor(n, key, cols, defaults) {
    const box = el('div', { class: 'list-rows' });
    const rows = n.data[key] = n.data[key] || [];
    const redraw = () => {
      box.innerHTML = '';
      rows.forEach((r, i) => {
        const line = el('div', { class: 'lrow' + (cols.length === 3 ? ' three' : '') });
        cols.forEach(c => {
          let ctl;
          if (c.options) { ctl = el('select'); c.options.forEach(o => ctl.append(el('option', { value: o, selected: r[c.key] === o }, o))); ctl.onchange = ev => { r[c.key] = ev.target.value; refreshNode(n); changed(); }; }
          else { ctl = el('input', { value: r[c.key] || '', placeholder: c.ph, list: c.list }); ctl.oninput = ev => { r[c.key] = ev.target.value; refreshNode(n); changed(); }; }
          line.append(ctl);
        });
        line.append(el('button', { class: 'small fix', title: 'Entfernen', onclick: () => { rows.splice(i, 1); redraw(); refreshNode(n); changed(); } }, '×'));
        box.append(line);
      });
      box.append(el('button', { class: 'small', onclick: () => { rows.push(Object.assign({}, defaults)); redraw(); changed(); } }, '+ Zeile'));
    };
    redraw();
    return box;
  }

  function renderEffectProps(pane, n) {
    const d = n.data;
    const pIn = incoming(n.id, 'param')[0];
    pane.append(
      el('div', { class: 'desc' }, tx(D.effects[d.effect].desc)),
      F('Effekt', sel(n, 'effect', Object.keys(D.effects), { rerender: true }))
    );
    if (!pIn) pane.append(el('button', { onclick: () => {
      const alt = d.effect === 'Deny' ? 'Audit' : d.effect === 'Audit' ? 'Deny' : 'Audit';
      const av = isINE(d.effect) || d.effect === 'Modify' || d.effect === 'Append' ? [d.effect, 'Disabled'] : [d.effect, alt, 'Disabled'];
      const name = state.nodes.some(x => x.type === 'parameter' && x.data.name === 'effect') ? 'effect' + uid().slice(0, 3) : 'effect';
      const p = { id: uid(), type: 'parameter', x: n.x - 270, y: n.y + 40, data: { name, type: 'String', displayName: tx('Effekt'), description: tx('Aktiviert oder deaktiviert die Ausführung der Policy'), allowedValues: av.join(', '), defaultValue: d.effect } };
      state.nodes.push(p); addEdge(p.id, n.id, 'param'); render(); renderProps(); changed(); toast('Effekt-Parameter angelegt');
    }, html: PB_ICON('settings') + 'Effekt als Parameter (bei Zuweisung wählbar)' }), el('br'), el('br'));
    else pane.append(el('div', { class: 'desc', html: tx('Effekt wird über Parameter {p} gesteuert (Standard: {d}).', { p: `<code>${esc(pIn.data.name)}</code>`, d: esc(pIn.data.defaultValue) }) }));

    const roleField = () => {
      const pick = el('select', { onchange: ev => { if (!ev.target.value) return; const cur = G.splitList(d.roleDefinitionIds); if (!cur.includes(ev.target.value)) cur.push(ev.target.value); d.roleDefinitionIds = cur.join('\n'); renderProps(); changed(); } },
        el('option', { value: '' }, '+ Rolle hinzufügen …'), ...D.roles.map(r => el('option', { value: r.id }, tx(r.label))));
      return [F('roleDefinitionIds', ta(n, 'roleDefinitionIds', { rows: 3 }), 'Rechte der Managed Identity'), pick, el('br'), el('br')];
    };

    switch (d.effect) {
      case 'Modify':
        pane.append(...roleField(),
          F('conflictEffect', sel(n, 'conflictEffect', [['', '(Standard)'], 'audit', 'deny', 'disabled'])),
          F('Operationen', listEditor(n, 'operations', [{ key: 'operation', options: ['addOrReplace', 'add', 'remove'] }, { key: 'field', ph: "tags['Name']", list: 'dlAlias' }, { key: 'value', ph: 'Wert / Ausdruck', list: 'dlExpr' }], { operation: 'addOrReplace', field: '', value: '' })),
          datalist('dlAlias', allAliases()), datalist('dlExpr', exprList()));
        break;
      case 'Append':
        pane.append(F('Anzuhängende Felder', listEditor(n, 'appendItems', [{ key: 'field', ph: 'Feld/Alias', list: 'dlAlias' }, { key: 'value', ph: 'Wert (JSON erlaubt)', list: 'dlExpr' }], { field: '', value: '' })), datalist('dlAlias', allAliases()), datalist('dlExpr', exprList()));
        break;
      case 'AuditIfNotExists': case 'DeployIfNotExists': {
        pane.append(
          el('div', { class: 'desc', html: tx('Bedingungen für die <b>zugehörige</b> Ressource an den Eingang „Existenzbedingung“ hängen.') }),
          F('details.type', inp(n, 'detailsType', { list: 'dlTypes' }), 'zugehörige Ressource'),
          datalist('dlTypes', ['Microsoft.Insights/diagnosticSettings', 'Microsoft.Security/pricings', 'Microsoft.Compute/virtualMachines/extensions', 'Microsoft.Network/privateEndpoints', 'Microsoft.Authorization/locks', ...D.resourceTypes.map(r => r.type)]),
          F('details.name', inp(n, 'detailsName', { placeholder: 'optional' })),
          F('existenceScope', sel(n, 'existenceScope', [['', '(Standard: resourceGroup)'], 'resourceGroup', 'subscription']))
        );
        if (d.effect === 'DeployIfNotExists') {
          pane.append(...roleField(),
            el('div', { class: 'row' }, F('evaluationDelay', inp(n, 'evaluationDelay', { placeholder: 'z. B. AfterProvisioning' })), F('deploymentScope', sel(n, 'deploymentScope', ['resourceGroup', 'subscription']))),
            F('ARM-Deployment-Template', ta(n, 'template', { rows: 12 })),
            F('Deployment-Parameter', ta(n, 'deployParams', { rows: 4 }), 'JSON'),
            el('button', { class: 'small', onclick: () => { d.template = DINE_TEMPLATE; renderProps(); changed(); } }, 'Beispiel-Template einsetzen'));
        }
        break;
      }
      case 'DenyAction':
        pane.append(F('Kaskade bei Löschen der Ressourcengruppe', sel(n, 'cascadeRg', [['', '(keine Angabe)'], ['deny', 'deny – auch RG-Löschung blockieren'], ['allow', 'allow – RG-Löschung erlauben']])), el('div', { class: 'desc' }, 'actionNames: ["delete"]'));
        break;
      case 'Manual':
        pane.append(F('defaultState', sel(n, 'defaultState', ['Unknown', 'Compliant', 'NonCompliant'])));
        break;
    }
    // Eingänge, die durch Effektwechsel ungültig wurden, entfernen
    if (!isINE(d.effect)) state.edges = state.edges.filter(e => !(e.to === n.id && e.toPort === 'existence'));
  }

  // ======================= Code-Ausgabe =======================
  const FORMATS = {
    portal: { label: 'Portal', lang: 'json', desc: 'Azure-Portal → Policy → Definitionen → „+ Policydefinition“ → in „Richtlinienregel“ einfügen.' },
    rest: { label: 'Definition JSON', lang: 'json', desc: 'Vollständige Ressource (wie „az policy definition show“) – für Policy-as-Code / EPAC / REST.' },
    bicep: { label: 'Bicep', lang: 'bicep', desc: 'Direkt bereitstellbar per az deployment mg/sub create.' },
    cli: { label: 'Azure CLI', lang: 'sh', desc: 'Befehle für az CLI / PowerShell; rules.json und params.json separat herunterladen.' },
    explain: { label: 'Erklärung', lang: 'explain', desc: 'Die Policy in Klartext – zum Prüfen und für die Dokumentation.' }
  };
  function fmtBar(bar, current, onPick, formats) {
    bar.innerHTML = '';
    Object.entries(formats).forEach(([k, f]) => bar.append(el('button', { class: k === current ? 'active' : '', onclick: () => onPick(k) }, f.label)));
    bar.append(el('div', { class: 'fdesc' }, formats[current].desc));
  }
  function policyOutput(res, f) {
    if (f === 'portal') return json(res.portal);
    if (f === 'rest') return json(res.rest);
    if (f === 'bicep') return G.policyBicep(res);
    return G.policyCli(res);
  }
  function renderCode() {
    const res = lastResult; if (!res || !res.props) return;
    fmtBar($('#fmtBar'), codeFmt, k => { codeFmt = k; renderCode(); }, FORMATS);
    const isEx = codeFmt === 'explain';
    $('#codeOut').classList.toggle('hidden', isEx); $('#explainOut').classList.toggle('hidden', !isEx);
    $('#btnCopy').classList.toggle('hidden', isEx); $('#btnDownload').classList.toggle('hidden', isEx);
    if (isEx) { $('#explainOut').innerHTML = PB_EXPLAIN.policy(res.props); $('#extraDownloads').innerHTML = ''; return; }
    $('#codeOut').innerHTML = highlight(policyOutput(res, codeFmt), FORMATS[codeFmt].lang);
    const ex = $('#extraDownloads'); ex.innerHTML = '';
    if (codeFmt === 'cli') {
      ex.append(el('button', { onclick: () => download(res.name + '.rules.json', json(res.props.policyRule)) }, 'rules.json'),
        el('button', { onclick: () => download(res.name + '.params.json', json(res.props.parameters)) }, 'params.json'));
    }
  }
  $('#btnCopy').onclick = () => { navigator.clipboard.writeText(policyOutput(lastResult, codeFmt)).then(() => toast('In Zwischenablage kopiert'), () => toast('Kopieren nicht erlaubt – bitte markieren')); };
  $('#btnDownload').onclick = () => {
    const ext = { portal: '.portal.json', rest: '.json', bicep: '.bicep', cli: '.sh' }[codeFmt];
    download(lastResult.name + ext, policyOutput(lastResult, codeFmt));
  };

  function renderIssues(list, ul, badge, onClick) {
    ul.innerHTML = '';
    const errs = list.filter(i => i.level === 'error').length, warns = list.length - errs;
    badge.innerHTML = errs || warns || PB_ICON('check');
    badge.className = 'badge ' + (errs ? 'err' : warns ? 'warn' : 'ok');
    if (!list.length) ul.append(el('li', { class: 'ok' }, el('b', null, 'OK'), 'Keine Probleme gefunden.'));
    list.forEach(i => ul.append(el('li', { class: i.level, onclick: () => onClick && onClick(i) }, el('b', null, i.level === 'error' ? 'Fehler' : 'Hinweis'), i.msg)));
  }

  let changeTimer;
  function changed() {
    if (PB_SUG.autoName()) {
      const pn = state.nodes.find(x => x.type === 'policy'); const div = nodesEl.querySelector(`.node[data-id="${pn.id}"] .nbody`);
      if (div) div.innerHTML = summary(pn);
      if (selected === pn.id) renderProps();
    }
    lastResult = G.buildPolicy(state);
    renderCode();
    renderIssues(lastResult.issues, $('#issueList'), $('#issueCount'), i => { if (i.nodeId) select(i.nodeId); });
    nodesEl.querySelectorAll('.node').forEach(div => div.classList.toggle('has-err', lastResult.issues.some(i => i.level === 'error' && i.nodeId === div.dataset.id)));
    PB_SUG.render();
    clearTimeout(changeTimer); changeTimer = setTimeout(save, 300);
  }

  // ======================= Kopfzeile =======================
  const tm = $('#templateMenu');
  PB_TEMPLATES.forEach(t => tm.append(el('button', { onclick: () => { const s = JSON.parse(JSON.stringify(t.state)); s.nodes.forEach(n => ['displayName', 'description'].forEach(k => { if (n.data[k]) n.data[k] = tx(n.data[k]); })); loadState(s); tm.classList.remove('open'); toast(tx('Vorlage geladen') + ': ' + tx(t.title)); } }, tx(t.title), el('small', null, tx(t.sub)))));
  $('#btnTemplates').onclick = ev => { ev.stopPropagation(); tm.classList.toggle('open'); };
  document.addEventListener('click', () => tm.classList.remove('open'));
  function loadState(s, opts) { state = normalize(s); selected = null; render(); changed(); renderProps(); requestAnimationFrame(opts && opts.layout ? layout : fit); }
  $('#btnNew').onclick = () => { if (confirm('Aktuelle Policy verwerfen und neu beginnen?')) loadState(emptyState()); };
  $('#btnExportProj').onclick = () => download((lastResult.name || 'policy') + '.pbproj.json', json({ app: 'azure-policy-builder', version: 1, state }));
  $('#fileImport').onchange = ev => {
    const f = ev.target.files[0]; if (!f) return;
    f.text().then(t => {
      try {
        const o = JSON.parse(t);
        if (o.state) loadState(o.state);
        else if (o.library) { library = o.library; store.set('pb.library', library); renderInitiative(); }
        else throw new Error();
        toast('Projekt geladen');
      } catch (e) { alert('Datei ist kein Policy-Builder-Projekt.'); }
    });
    ev.target.value = '';
  };
  $('#btnToLib').onclick = () => {
    const res = G.buildPolicy(state);
    if (res.issues.some(i => i.level === 'error') && !confirm('Die Policy enthält noch Fehler. Trotzdem in die Bibliothek übernehmen?')) return;
    const existing = library.find(l => l.name === res.name);
    if (existing && !confirm(tx('„{n}“ ist bereits in der Bibliothek. Überschreiben?', { n: res.name }))) return;
    const item = { id: existing ? existing.id : uid(), name: res.name, displayName: res.props.displayName, definition: res.rest, state: JSON.parse(JSON.stringify(state)) };
    if (existing) library[library.indexOf(existing)] = item; else library.push(item);
    store.set('pb.library', library); updateLibCount(); toast('In Bibliothek gespeichert – siehe Tab „Initiative“');
  };

  // ======================= Moduswechsel =======================
  function switchMode(m) {
    document.querySelectorAll('.mode').forEach(x => x.classList.toggle('active', x.dataset.mode === m));
    $('#policyView').classList.toggle('hidden', m !== 'policy');
    $('#initiativeView').classList.toggle('hidden', m !== 'initiative');
    $('#catalogView').classList.toggle('hidden', m !== 'catalog');
    $('#policyActions').classList.toggle('hidden', m !== 'policy');
    if (m === 'initiative') renderInitiative();
    if (m === 'policy') renderEdges();
    if (m === 'catalog') PB_CAT.render();
  }
  document.querySelectorAll('.mode').forEach(b => b.onclick = () => switchMode(b.dataset.mode));
  function addToInitiative(members, meta) {
    if (meta && !initiative.members.length) Object.assign(initiative, meta, { name: G.safeName(meta.displayName).toLowerCase().slice(0, 60) });
    initiative.members.push(...members);
    saveIni(); switchMode('initiative');
  }
  function updateLibCount() { $('#libCount').textContent = library.length; }

  // ======================= Initiative =======================
  const INI_FORMATS = {
    rest: { label: 'Definition JSON', lang: 'json', desc: 'policySetDefinition (REST / Policy-as-Code). Custom-Policies müssen vorher im Ziel-Scope existieren.' },
    bicep: { label: 'Bicep (inkl. Policies)', lang: 'bicep', desc: 'Legt alle Custom-Policies UND die Initiative in einem Deployment an.' },
    cli: { label: 'Azure CLI', lang: 'sh', desc: 'Befehle; benötigte JSON-Dateien über die Buttons herunterladen.' }
  };
  let iniResult = null;
  const saveIni = () => store.set('pb.initiative', initiative);

  function iniField(label, key, ctlType, options, sub) {
    let c;
    if (ctlType === 'select') { c = el('select'); options.forEach(([v, l]) => c.append(el('option', { value: v, selected: initiative[key] === v }, l))); c.onchange = ev => { initiative[key] = ev.target.value; iniChanged(); }; }
    else if (ctlType === 'textarea') { c = el('textarea', { rows: 2 }); c.value = initiative[key] || ''; c.oninput = ev => { initiative[key] = ev.target.value; iniChanged(); }; }
    else { c = el('input', { value: initiative[key] || '', list: options }); c.oninput = ev => { initiative[key] = ev.target.value; iniChanged(); }; }
    return F(label, c, sub);
  }
  function renderInitiative() {
    updateLibCount();
    const f = $('#iniForm'); f.innerHTML = '';
    f.append(iniField('Anzeigename', 'displayName'), iniField('Name (ID)', 'name'), iniField('Beschreibung', 'description', 'textarea'),
      el('div', { class: 'row' }, iniField('Kategorie', 'category', 'input', 'dlCat2'), iniField('Version', 'version')), datalist('dlCat2', D.categories),
      el('div', { class: 'row' }, iniField('Definitions-Scope', 'scopeType', 'select', [['managementGroup', 'Management Group'], ['subscription', 'Subscription']]), iniField(initiative.scopeType === 'subscription' ? 'Subscription-ID' : 'MG-ID', 'scopeId')));
    f.querySelector('select').addEventListener('change', renderInitiative);

    const ll = $('#libList'); ll.innerHTML = '';
    if (!library.length) ll.append(el('li', { class: 'muted' }, 'Noch leer.'));
    library.forEach(l => ll.append(el('li', null,
      el('div', { class: 't' }, el('b', null, l.displayName), el('small', null, l.name)),
      el('button', { class: 'small', title: 'Im Editor öffnen', onclick: () => { loadState(JSON.parse(JSON.stringify(l.state))); document.querySelector('.mode[data-mode="policy"]').click(); } }, '✎'),
      el('button', { class: 'small', title: 'Aus Bibliothek löschen', onclick: () => { if (!confirm(tx('„{n}“ aus der Bibliothek löschen?', { n: l.displayName }))) return; library = library.filter(x => x !== l); initiative.members = initiative.members.filter(m => m.libId !== l.id); store.set('pb.library', library); renderInitiative(); } }, '✕'),
      el('button', { class: 'small primary', title: 'Zur Initiative hinzufügen', onclick: () => { initiative.members.push({ kind: 'custom', libId: l.id, refId: l.name }); renderInitiative(); } }, '→'))));

    const bf = $('#builtinForm'); bf.innerHTML = '';
    const bsel = el('select', null, ...D.builtins.map((b, i) => el('option', { value: i }, tx(b.name))), el('option', { value: 'custom' }, 'Andere ID eingeben …'));
    bf.append(F('Built-in', bsel), el('button', { onclick: () => {
      const b = D.builtins[bsel.value];
      initiative.members.push(b ? { kind: 'builtin', defId: b.id, refId: G.safeName(b.name).toLowerCase(), label: b.name, paramsJson: json(b.params) } : { kind: 'builtin', defId: '/providers/Microsoft.Authorization/policyDefinitions/<guid>', refId: 'builtin' + (initiative.members.length + 1), label: 'Built-in Policy', paramsJson: '{}' });
      renderInitiative();
    } }, '+ Hinzufügen'), el('p', { class: 'hint' }, 'IDs im Portal unter Policy → Definitionen oder via „az policy definition list“.'));

    const mm = $('#iniMembers'); mm.innerHTML = '';
    if (!initiative.members.length) mm.append(el('div', { class: 'empty' }, 'Füge links Policies aus der Bibliothek (→) oder Built-ins hinzu.'));
    initiative.members.forEach((m, i) => {
      const lib = m.kind === 'custom' ? library.find(l => l.id === m.libId) : null;
      const refIn = el('input', { value: m.refId || '', title: 'policyDefinitionReferenceId' }); refIn.oninput = ev => { m.refId = ev.target.value; iniChanged(); };
      const mv = dir => { const j = i + dir; if (j < 0 || j >= initiative.members.length) return; [initiative.members[i], initiative.members[j]] = [initiative.members[j], initiative.members[i]]; renderInitiative(); };
      const box = el('div', { class: 'member' },
        el('div', { class: 'mh' }, el('span', { class: 'tag' + (m.kind === 'builtin' ? ' builtin' : '') }, m.kind === 'builtin' ? 'Built-in' : 'Custom'),
          el('b', null, lib ? lib.displayName : (m.label || 'Built-in')),
          el('button', { class: 'small', onclick: () => mv(-1) }, '↑'), el('button', { class: 'small', onclick: () => mv(1) }, '↓'),
          el('button', { class: 'small danger', onclick: () => { initiative.members.splice(i, 1); renderInitiative(); } }, '×')),
        el('div', { class: 'mb' }, F('Referenz-ID', refIn)));
      const mb = box.querySelector('.mb');
      if (m.kind === 'builtin' && m.paramDefs) {
        const ps = Object.keys(m.paramDefs);
        mb.append(el('div', { class: 'params' }, el('code', null, m.defId)),
          el('div', { class: 'params' }, ps.length ? 'Parameter werden als Initiative-Parameter durchgereicht: ' + ps.map(p => `${G.safeName(m.refId)}_${p}`.replace(/[^A-Za-z0-9_]/g, '_')).join(', ') : 'Keine Parameter.'));
      } else if (lib) {
        const ps = Object.keys(lib.definition.properties.parameters || {});
        mb.append(el('div', { class: 'params' }, ps.length ? 'Parameter werden als Initiative-Parameter durchgereicht: ' + ps.map(p => `${G.safeName(m.refId)}_${p}`.replace(/[^A-Za-z0-9_]/g, '_')).join(', ') : 'Keine Parameter.'));
      } else if (m.kind === 'builtin') {
        const idIn = el('input', { value: m.defId || '' }); idIn.oninput = ev => { m.defId = ev.target.value; iniChanged(); };
        const pj = el('textarea', { rows: 3 }); pj.value = m.paramsJson || '{}'; pj.oninput = ev => { m.paramsJson = ev.target.value; iniChanged(); };
        mb.append(F('policyDefinitionId', idIn), F('Parameterwerte', pj, 'JSON: { "name": { "value": … } }'));
      } else mb.append(el('div', { class: 'params' }, 'Bibliothekseintrag wurde gelöscht.'));
      mm.append(box);
    });
    iniChanged();
  }
  function iniOutput(res, f) {
    if (f === 'rest') return json(res.rest);
    if (f === 'bicep') return G.initiativeBicep(res);
    return G.initiativeCli(res);
  }
  function iniChanged() {
    saveIni();
    iniResult = G.buildInitiative(initiative, library);
    fmtBar($('#iniFmtBar'), iniFmt, k => { iniFmt = k; iniChanged(); }, INI_FORMATS);
    $('#iniCodeOut').innerHTML = highlight(iniOutput(iniResult, iniFmt), INI_FORMATS[iniFmt].lang);
    renderIssues(iniResult.issues, $('#iniIssueList'), $('#iniIssueCount'));
    const ex = $('#iniExtra'); ex.innerHTML = '';
    if (iniFmt === 'cli') {
      ex.append(el('button', { onclick: () => download(iniResult.name + '.definitions.json', json(iniResult.props.policyDefinitions)) }, '↓ definitions.json'),
        el('button', { onclick: () => download(iniResult.name + '.params.json', json(iniResult.props.parameters)) }, '↓ params.json'));
      iniResult.customDefs.forEach(d => ex.append(
        el('button', { onclick: () => download(d.name + '.rules.json', json(d.properties.policyRule)) }, `↓ ${d.name}.rules.json`),
        el('button', { onclick: () => download(d.name + '.params.json', json(d.properties.parameters)) }, `↓ ${d.name}.params.json`)));
    }
  }
  document.querySelectorAll('#initiativeView .tab').forEach(b => b.onclick = () => {
    document.querySelectorAll('#initiativeView .tab').forEach(x => x.classList.toggle('active', x === b));
    document.querySelectorAll('#initiativeView .tabpane').forEach(p => p.classList.toggle('active', p.id === 'itab-' + b.dataset.itab));
  });
  $('#iniCopy').onclick = () => navigator.clipboard.writeText(iniOutput(iniResult, iniFmt)).then(() => toast('In Zwischenablage kopiert'));
  $('#iniDownload').onclick = () => download(iniResult.name + ({ rest: '.json', bicep: '.bicep', cli: '.sh' }[iniFmt]), iniOutput(iniResult, iniFmt));

  // ======================= Modal =======================
  function openModal(title, body, buttons) {
    const m = $('#modal');
    $('#modalTitle').textContent = title;
    const b = $('#modalBody'); b.innerHTML = ''; b.append(body);
    const f = $('#modalFoot'); f.innerHTML = '';
    (buttons || [['Schließen', null]]).forEach(([label, fn, cls]) => f.append(el('button', { class: cls || '', onclick: () => { if (fn && fn() === false) return; closeModal(); } }, label)));
    m.classList.remove('hidden');
  }
  function closeModal() { $('#modal').classList.add('hidden'); }
  $('#modalClose').onclick = closeModal;
  $('#modal').addEventListener('pointerdown', ev => { if (ev.target.id === 'modal') closeModal(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeModal(); });
  $('#btnWizard').onclick = () => PB_WIZ.open();
  $('#brandMeta').textContent = 'v' + PB_VERSION + ' · © 2026 Kim Weiland';
  $('#btnAbout').onclick = () => {
    const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
    openModal('Über Azure Policy Builder', el('div', { class: 'about' },
      el('p', null, 'Policy Definitions und Initiativen per Klick bauen – mit Katalog der Microsoft-Built-ins.'),
      el('p', { class: 'about-meta' }, 'Version ' + PB_VERSION + ' · © 2026 Kim Weiland · ', link('https://github.com/KWeiland/Azure-Policy-Builder/blob/main/LICENSE', 'MIT-Lizenz')),
      el('p', null, 'Fragen, Feedback oder Ideen? Schreib mir gern auf ', link('https://www.linkedin.com/in/kim-weiland', 'LinkedIn'), '.'),
      el('p', null, 'Quellcode und Fehlermeldungen: ', link('https://github.com/KWeiland/Azure-Policy-Builder', 'GitHub')),
      el('p', { class: 'about-note' }, 'Katalogdaten: Azure/azure-policy (Microsoft, MIT-Lizenz). Kein offizielles Microsoft-Produkt. Erzeugte Policies vor dem produktiven Einsatz mit dem Effekt „Audit“ testen.')
    ));
  };
  $('#btnImport').onclick = () => PB_IMP.open();
  function importInitiative(ini) {
    initiative = ini; saveIni();
    document.querySelector('.mode[data-mode="initiative"]').click();
  }

  window.PB_APP = { get state() { return state; }, get result() { return lastResult; }, el, F, toast, openModal, closeModal, loadState, showTab, uniqueParamName, importInitiative, switchMode, addToInitiative,
    addNode(type, data, x, y) { const n = { id: uid(), type, x: Math.round(x || 0), y: Math.round(y || 0), data }; state.nodes.push(n); return n; },
    link(from, to, port) { addEdge(from, to, port); },
    commit(opts) { render(); changed(); renderProps(); if (opts && opts.layout) requestAnimationFrame(layout); },
    copyCode(fmt) { navigator.clipboard.writeText(policyOutput(lastResult, fmt)).then(() => toast('Portal-JSON kopiert – im Azure-Portal einfügen'), () => { showTab('code'); toast('Kopieren nicht erlaubt – bitte im Code-Tab markieren'); }); } };
  // ======================= Start =======================
  PB_ICONS_FILL();
  applyView(); render(); changed(); renderProps(); updateLibCount();
  requestAnimationFrame(() => { fit(); renderEdges(); });
  window.addEventListener('resize', renderEdges);
})();
