/* Policy-Katalog: offizielle Built-in-Policies nach Themenfeldern finden und übernehmen */
(function () {
  const TP = PB_TOPICS;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const I = PB_ICON;
  const EFF_FILTER = ['Deny', 'Audit', 'Modify', 'DeployIfNotExists', 'AuditIfNotExists', 'Append', 'DenyAction'];
  const EFF_SHORT = { DeployIfNotExists: 'DINE', AuditIfNotExists: 'AINE' };

  let data = null, loading = null;
  const defsCache = {};
  const st = { view: 'policies', q: '', area: null, aspect: null, effects: [], preview: false, deprecated: false, preset: null, sort: 'rel', limit: 150, selected: new Set(), detail: null, detailTab: 'explain' };

  function load() {
    if (data) return Promise.resolve(data);
    if (!loading) loading = fetch('data/catalog.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(d => { data = d; d.byId = new Map(d.policies.map(p => [p.i, p])); return d; })
      .catch(e => { loading = null; throw new Error('Katalog konnte nicht geladen werden. Bitte die App über start.cmd bzw. einen lokalen Server öffnen (nicht per Doppelklick auf index.html).'); });
    return loading;
  }
  function loadDef(p) {
    if (defsCache[p.f]) return Promise.resolve(defsCache[p.f][p.i]);
    return fetch(`data/defs/${p.f}.json`).then(r => r.json()).then(d => { defsCache[p.f] = d; return d[p.i]; });
  }

  // ---------- Filtern ----------
  function score(p) {
    let s = 0;
    if (p.x) s -= 100; if (p.p) s -= 20;
    if (p.e.includes('Deny')) s += 6; if (p.e.includes('Modify') || p.e.includes('DeployIfNotExists')) s += 4; if (p.e.includes('Audit') || p.e.includes('AuditIfNotExists')) s += 3;
    if (st.q && p.n.toLowerCase().includes(st.q.toLowerCase())) s += 10;
    return s;
  }
  function filtered() {
    const toks = st.q.toLowerCase().split(/\s+/).filter(Boolean);
    let list = data.policies.filter(p =>
      (st.deprecated || !p.x) && (st.preview || !p.p) &&
      (!st.area || p.a.includes(st.area)) && (!st.aspect || p.s.includes(st.aspect)) &&
      (!st.effects.length || st.effects.some(e => p.e.includes(e))) &&
      (!toks.length || toks.every(t => (p.n + ' ' + p.d + ' ' + p.c + ' ' + p.i + ' ' + p.t.join(' ')).toLowerCase().includes(t))));
    if (st.sort === 'rel') list.sort((a, b) => score(b) - score(a) || a.n.localeCompare(b.n));
    if (st.sort === 'name') list.sort((a, b) => a.n.localeCompare(b.n));
    if (st.sort === 'cat') list.sort((a, b) => a.c.localeCompare(b.c) || a.n.localeCompare(b.n));
    return list;
  }
  function filteredSets() {
    const toks = st.q.toLowerCase().split(/\s+/).filter(Boolean);
    return data.initiatives.filter(s => (st.deprecated || !s.x) && (st.preview || !s.p) &&
      (!toks.length || toks.every(t => (s.n + ' ' + s.d + ' ' + s.c).toLowerCase().includes(t))) &&
      (!st.area || s.ids.some(id => { const p = data.byId.get(id); return p && p.a.includes(st.area); })));
  }
  const isFiltered = () => st.q || st.area || st.aspect || st.effects.length || st.preset;

  // ---------- Rendering ----------
  function render() {
    const root = $('#catalogView');
    if (!data) {
      root.innerHTML = `<div class="cat-loading">Katalog wird geladen …</div>`;
      load().then(render, e => root.innerHTML = `<div class="cat-loading err">${esc(e.message)}</div>`);
      return;
    }
    if (!root.querySelector('.cat-side')) build(root);
    renderSide(); renderList(); renderDetail();
  }
  function build(root) {
    root.innerHTML = `
      <aside class="cat-side">
        <div class="cat-search">${I('search')}<input id="catQ" placeholder="Suchen: z. B. openai, private link, tls …" autocomplete="off"></div>
        <div class="cat-seg" id="catView"><button data-v="policies">Policies</button><button data-v="initiatives">Initiativen</button></div>
        <div class="cat-h">Anwendungsfälle</div><div id="catPresets" class="cat-presets"></div>
        <div class="cat-h">Bereiche</div><div id="catAreas" class="cat-areas"></div>
        <div class="cat-h">Schutzziele</div><div id="catAspects" class="cat-chips"></div>
        <div class="cat-h">Effekt</div><div id="catEff" class="cat-chips"></div>
        <label class="check"><input type="checkbox" id="catPrev"> Vorschau-Policies zeigen</label>
        <label class="check"><input type="checkbox" id="catDep"> Veraltete Policies zeigen</label>
        <p class="cat-src">${tx('Quelle: offizielle Built-in-Definitionen aus')} <a href="https://github.com/Azure/azure-policy" target="_blank" rel="noopener">Azure/azure-policy</a> · ${tx('Stand')} ${esc(data.built)}</p>
      </aside>
      <section class="cat-main"><div class="cat-head" id="catHead"></div><div class="cat-list" id="catList"></div></section>
      <aside class="cat-detail" id="catDetail"></aside>`;
    const q = $('#catQ'); let t;
    q.oninput = () => { clearTimeout(t); t = setTimeout(() => { st.q = q.value.trim(); st.limit = 150; st.preset = null; renderSide(); renderList(); }, 150); };
    $('#catView').onclick = ev => { const b = ev.target.closest('button'); if (b) { st.view = b.dataset.v; st.detail = null; renderSide(); renderList(); renderDetail(); } };
    $('#catPrev').onchange = ev => { st.preview = ev.target.checked; renderSide(); renderList(); };
    $('#catDep').onchange = ev => { st.deprecated = ev.target.checked; renderSide(); renderList(); };
  }
  function counts(key, val) {
    return data.policies.filter(p => (st.deprecated || !p.x) && (st.preview || !p.p) && p[key].includes(val)).length;
  }
  function renderSide() {
    document.querySelectorAll('#catView button').forEach(b => b.classList.toggle('active', b.dataset.v === st.view));
    $('#catPresets').innerHTML = TP.presets.map(p => `<button class="cat-preset${st.preset === p.id ? ' active' : ''}" data-p="${p.id}" title="${esc(tx(p.desc))}">${I('arrowRight')}<span>${esc(tx(p.label))}</span></button>`).join('');
    $('#catPresets').onclick = ev => { const b = ev.target.closest('[data-p]'); if (b) applyPreset(b.dataset.p); };
    $('#catAreas').innerHTML = TP.areas.map(a => `<button class="cat-area${st.area === a.id ? ' active' : ''}" data-a="${a.id}" title="${esc(tx(a.desc))}">${I(a.icon)}<span>${esc(tx(a.label))}</span><em>${counts('a', a.id)}</em></button>`).join('');
    $('#catAreas').onclick = ev => { const b = ev.target.closest('[data-a]'); if (b) { st.area = st.area === b.dataset.a ? null : b.dataset.a; st.preset = null; st.limit = 150; renderSide(); renderList(); } };
    $('#catAspects').innerHTML = TP.aspects.map(a => `<button class="chip-b${st.aspect === a.id ? ' on' : ''}" data-s="${a.id}">${esc(tx(a.label))}</button>`).join('');
    $('#catAspects').onclick = ev => { const b = ev.target.closest('[data-s]'); if (b) { st.aspect = st.aspect === b.dataset.s ? null : b.dataset.s; st.preset = null; renderSide(); renderList(); } };
    $('#catEff').innerHTML = EFF_FILTER.map(e => `<button class="chip-b${st.effects.includes(e) ? ' on' : ''}" data-e="${e}" title="${e}">${EFF_SHORT[e] || e}</button>`).join('');
    $('#catEff').onclick = ev => { const b = ev.target.closest('[data-e]'); if (b) { const e = b.dataset.e; st.effects = st.effects.includes(e) ? st.effects.filter(x => x !== e) : [...st.effects, e]; renderSide(); renderList(); } };
  }
  function applyPreset(id) {
    const p = TP.presets.find(x => x.id === id);
    if (st.preset === id) { st.preset = null; st.area = st.aspect = null; st.effects = []; }
    else { st.preset = id; st.area = p.area || null; st.aspect = p.aspect || null; st.effects = p.effects || []; st.q = ''; $('#catQ').value = ''; }
    st.view = 'policies'; st.limit = 150; renderSide(); renderList();
  }

  function effChips(list, def) {
    return list.map(e => `<span class="eff-chip e-${e.toLowerCase()}${e === def ? ' def' : ''}" title="${e}${e === def ? ' (' + tx('Standard') + ')' : ''}">${EFF_SHORT[e] || e}</span>`).join('');
  }
  function renderList() {
    const head = $('#catHead'), box = $('#catList');
    if (st.view === 'initiatives') return renderSets(head, box);
    if (!isFiltered()) return renderOverview(head, box);
    const list = filtered();
    const preset = st.preset && TP.presets.find(x => x.id === st.preset);
    const area = st.area && TP.areas.find(a => a.id === st.area);
    const sel = st.selected.size;
    head.innerHTML = `
      <div class="cat-title">
        <div><h2>${esc(tx(preset ? preset.label : area ? area.label : 'Suchergebnis'))}</h2>
        <p>${esc(preset ? tx(preset.desc) : area ? tx(area.desc) : '')}</p></div>
        <button class="small" id="catReset">${I('x')}Filter zurücksetzen</button>
      </div>
      <div class="cat-bar">
        <span><b>${list.length}</b> Policies</span>
        <select id="catSort"><option value="rel">Relevanz</option><option value="name">Name</option><option value="cat">Kategorie</option></select>
        <button class="small" id="catSelAll">${I('check')}${list.length > 300 ? tx('Erste 300 auswählen') : tx('Alle auswählen')}</button>
        <span class="grow"></span>
        ${sel ? `<span class="cat-selinfo">${tx('{n} ausgewählt', { n: sel })}</span><button class="small" id="catSelClear">Leeren</button><button class="small primary" id="catToIni">${I('layers')}Als Initiative übernehmen</button>` : '<span class="hint" style="margin:0">Policies anhaken, um daraus eine Initiative zu bauen</span>'}
      </div>`;
    $('#catSort').value = st.sort;
    $('#catSort').onchange = ev => { st.sort = ev.target.value; renderList(); };
    $('#catReset').onclick = () => { Object.assign(st, { q: '', area: null, aspect: null, effects: [], preset: null }); $('#catQ').value = ''; renderSide(); renderList(); };
    $('#catSelAll').onclick = () => { list.slice(0, 300).forEach(p => st.selected.add(p.i)); renderList(); };
    if (sel) { $('#catSelClear').onclick = () => { st.selected.clear(); renderList(); }; $('#catToIni').onclick = () => toInitiative([...st.selected]); }
    box.innerHTML = list.slice(0, st.limit).map(p => `
      <div class="cat-row${st.detail === p.i ? ' active' : ''}" data-i="${p.i}">
        <input type="checkbox" ${st.selected.has(p.i) ? 'checked' : ''} aria-label="Auswählen">
        <div class="cat-row-main">
          <div class="cat-row-t">${esc(p.n)}</div>
          <div class="cat-row-m"><span>${esc(p.c)}</span>${p.p ? '<span class="flag">Vorschau</span>' : ''}${p.x ? '<span class="flag dep">Veraltet</span>' : ''}${effChips(p.e, p.ed)}</div>
        </div>
      </div>`).join('') + (list.length > st.limit ? `<button class="cat-more" id="catMore">${tx('Weitere {a} anzeigen ({b} übrig)', { a: Math.min(150, list.length - st.limit), b: list.length - st.limit })}</button>` : '') +
      (!list.length ? '<div class="cat-empty">Keine Treffer. Filter lockern oder anders suchen.</div>' : '');
    const more = $('#catMore'); if (more) more.onclick = () => { st.limit += 150; renderList(); };
    box.onclick = ev => {
      const row = ev.target.closest('.cat-row'); if (!row) return;
      const id = row.dataset.i;
      if (ev.target.type === 'checkbox') { ev.target.checked ? st.selected.add(id) : st.selected.delete(id); renderList(); return; }
      st.detail = id; box.querySelectorAll('.cat-row').forEach(r => r.classList.toggle('active', r === row)); renderDetail();
    };
  }
  function renderOverview(head, box) {
    head.innerHTML = `<div class="cat-title"><div><h2>Policy-Katalog</h2><p>${tx('{n} aktive Built-in-Policies von Microsoft, nach Themenfeldern sortiert. Wähle einen Anwendungsfall oder Bereich – oder suche direkt.', { n: data.policies.filter(p => !p.x && !p.p).length })}</p></div></div>`;
    box.innerHTML = `
      <div class="cat-sec-t">Anwendungsfälle</div>
      <div class="cat-cards">${TP.presets.map(p => {
        const n = data.policies.filter(x => !x.x && !x.p && (!p.area || x.a.includes(p.area)) && (!p.aspect || x.s.includes(p.aspect)) && (!p.effects || p.effects.some(e => x.e.includes(e)))).length;
        return `<button class="cat-card" data-p="${p.id}"><b>${esc(tx(p.label))}</b><span>${esc(tx(p.desc))}</span><em>${n} Policies</em></button>`; }).join('')}</div>
      <div class="cat-sec-t">Bereiche</div>
      <div class="cat-cards area">${TP.areas.filter(a => a.id !== 'other').map(a => `<button class="cat-card" data-a="${a.id}">${I(a.icon)}<b>${esc(tx(a.label))}</b><span>${esc(tx(a.desc))}</span><em>${counts('a', a.id)} Policies</em></button>`).join('')}</div>`;
    box.onclick = ev => {
      const c = ev.target.closest('.cat-card'); if (!c) return;
      if (c.dataset.p) applyPreset(c.dataset.p); else { st.area = c.dataset.a; renderSide(); renderList(); }
    };
  }
  function renderSets(head, box) {
    const list = filteredSets();
    head.innerHTML = `<div class="cat-title"><div><h2>Initiativen</h2><p>Fertige Policy-Sammlungen von Microsoft (z. B. Microsoft Cloud Security Benchmark). Öffnen, um die enthaltenen Policies zu übernehmen.</p></div></div><div class="cat-bar"><span><b>${list.length}</b> Initiativen</span></div>`;
    box.innerHTML = list.slice(0, 300).map(s => `<div class="cat-row${st.detail === s.i ? ' active' : ''}" data-i="${s.i}"><div class="cat-row-main"><div class="cat-row-t">${esc(s.n)}</div><div class="cat-row-m"><span>${esc(s.c)}</span><span>${s.k} Policies</span>${s.p ? '<span class="flag">Vorschau</span>' : ''}${s.x ? '<span class="flag dep">Veraltet</span>' : ''}</div></div></div>`).join('');
    box.onclick = ev => { const row = ev.target.closest('.cat-row'); if (row) { st.detail = row.dataset.i; renderList(); renderDetail(); } };
  }

  // ---------- Details ----------
  function renderDetail() {
    const box = $('#catDetail');
    if (!st.detail) { box.innerHTML = `<div class="cat-empty">${I('info')}<p>Policy anklicken, um Beschreibung, Klartext-Erklärung und JSON zu sehen.</p></div>`; return; }
    if (st.view === 'initiatives') return renderSetDetail(box);
    const p = data.byId.get(st.detail); if (!p) return;
    box.innerHTML = `<div class="cat-d-head"><h3>${esc(p.n)}</h3><div class="cat-row-m">${effChips(p.e, p.ed)}${p.p ? '<span class="flag">Vorschau</span>' : ''}${p.x ? '<span class="flag dep">Veraltet</span>' : ''}</div></div><div class="cat-loading">Lade Definition …</div>`;
    loadDef(p).then(def => {
      if (st.detail !== p.i) return;
      const areas = p.a.map(a => (TP.areas.find(x => x.id === a) || {}).label).filter(Boolean).map(x => tx(x)).join(', ');
      box.innerHTML = `
        <div class="cat-d-head"><h3>${esc(p.n)}</h3><div class="cat-row-m">${effChips(p.e, p.ed)}${p.p ? '<span class="flag">Vorschau</span>' : ''}${p.x ? '<span class="flag dep">Veraltet</span>' : ''}</div></div>
        <div class="cat-actions">
          <button class="primary" id="cdEdit">${I('puzzle')}Im Builder anpassen</button>
          <button id="cdIni">${I('layers')}Zur Initiative</button>
          <button id="cdSel">${st.selected.has(p.i) ? I('check') + 'Ausgewählt' : I('plus') + 'Auswählen'}</button>
        </div>
        <dl class="cat-meta">
          <dt>Kategorie</dt><dd>${esc(p.c)}</dd><dt>Bereiche</dt><dd>${esc(areas)}</dd>
          <dt>Version</dt><dd>${esc(p.v)}</dd><dt>Modus</dt><dd>${esc(p.m)}</dd>
          <dt>ID</dt><dd><code class="sel">${esc(def.id)}</code></dd>
        </dl>
        <div class="tabs cat-tabs"><button class="tab${st.detailTab === 'explain' ? ' active' : ''}" data-t="explain">Erklärung</button><button class="tab${st.detailTab === 'json' ? ' active' : ''}" data-t="json">JSON</button></div>
        <div class="cat-d-body">${st.detailTab === 'explain' ? PB_EXPLAIN.policy(def.properties) : `<div class="codebar"><button class="small" id="cdCopy">${I('copy')}Kopieren</button></div><pre class="code">${esc(JSON.stringify(def, null, 2))}</pre>`}</div>`;
      box.querySelector('.cat-tabs').onclick = ev => { const b = ev.target.closest('[data-t]'); if (b) { st.detailTab = b.dataset.t; renderDetail(); } };
      $('#cdEdit').onclick = () => openInBuilder(def);
      $('#cdIni').onclick = () => toInitiative([p.i]);
      $('#cdSel').onclick = () => { st.selected.has(p.i) ? st.selected.delete(p.i) : st.selected.add(p.i); renderList(); renderDetail(); };
      const cp = $('#cdCopy'); if (cp) cp.onclick = () => navigator.clipboard.writeText(JSON.stringify(def, null, 2)).then(() => PB_APP.toast('JSON kopiert'));
    }).catch(() => { box.querySelector('.cat-loading').textContent = 'Definition konnte nicht geladen werden.'; });
  }
  function renderSetDetail(box) {
    const s = data.initiatives.find(x => x.i === st.detail); if (!s) return;
    const pols = s.ids.map(id => data.byId.get(id)).filter(Boolean);
    box.innerHTML = `<div class="cat-d-head"><h3>${esc(s.n)}</h3><div class="cat-row-m"><span>${esc(s.c)}</span><span>${s.k} Policies</span></div></div>
      <p class="cat-desc">${esc(s.d)}</p>
      <div class="cat-actions"><button class="primary" id="csSel">${I('check')}${tx('Alle {n} auswählen', { n: pols.length })}</button><button id="csIni">${I('layers')}Als eigene Initiative übernehmen</button></div>
      <p class="hint">${tx('{a} von {b} enthaltenen Policies sind im Katalog (veraltete/manuelle Kontrollen ausgenommen).', { a: pols.length, b: s.k })}</p>
      <div class="cat-mini">${pols.slice(0, 400).map(p => `<div class="cat-mini-r" data-i="${p.i}">${esc(p.n)} ${effChips(p.e.slice(0, 3), p.ed)}</div>`).join('')}</div>`;
    $('#csSel').onclick = () => { pols.forEach(p => st.selected.add(p.i)); st.view = 'policies'; st.detail = null; Object.assign(st, { q: '', area: null, aspect: null, effects: [], preset: null }); PB_APP.toast(tx('{n} Policies ausgewählt', { n: pols.length })); renderSide(); renderListSelected(); renderDetail(); };
    $('#csIni').onclick = () => toInitiative(pols.map(p => p.i), { displayName: s.n + ' ' + tx('(angepasst)'), description: s.d });
    box.querySelector('.cat-mini').onclick = ev => { const r = ev.target.closest('[data-i]'); if (r) { st.view = 'policies'; st.detail = r.dataset.i; st.q = ''; renderSide(); renderListSelected(); renderDetail(); } };
  }
  function renderListSelected() {
    // Zeigt die aktuelle Auswahl als Liste
    st.q = ''; st.area = null; st.preset = null;
    const head = $('#catHead'), box = $('#catList');
    const list = [...st.selected].map(id => data.byId.get(id)).filter(Boolean);
    renderList();
    if (!isFiltered()) {
      head.innerHTML = `<div class="cat-title"><div><h2>${tx('Ausgewählte Policies')}</h2><p>${tx('{n} Policies ausgewählt', { n: list.length })}.</p></div></div><div class="cat-bar"><span class="grow"></span><button class="small" id="catSelClear">Leeren</button><button class="small primary" id="catToIni">${I('layers')}Als Initiative übernehmen</button></div>`;
      box.innerHTML = list.map(p => `<div class="cat-row${st.detail === p.i ? ' active' : ''}" data-i="${p.i}"><input type="checkbox" checked><div class="cat-row-main"><div class="cat-row-t">${esc(p.n)}</div><div class="cat-row-m"><span>${esc(p.c)}</span>${effChips(p.e, p.ed)}</div></div></div>`).join('');
      $('#catSelClear').onclick = () => { st.selected.clear(); renderList(); };
      $('#catToIni').onclick = () => toInitiative([...st.selected]);
      box.onclick = ev => { const row = ev.target.closest('.cat-row'); if (!row) return; if (ev.target.type === 'checkbox') { st.selected.delete(row.dataset.i); renderListSelected(); return; } st.detail = row.dataset.i; renderDetail(); };
    }
  }

  // ---------- Übernahme ----------
  function openInBuilder(def) {
    const copy = JSON.parse(JSON.stringify(def));
    const pr = copy.properties;
    copy.name = PB_GEN.safeName(pr.displayName).toLowerCase().slice(0, 56) + '-custom';
    pr.displayName = pr.displayName + ' ' + tx('(angepasst)');
    pr.policyType = 'Custom';
    PB_APP.switchMode('policy');
    PB_APP.toast(PB_IMP.run(JSON.stringify(copy)), 5000);
  }
  async function toInitiative(ids, meta) {
    const pols = ids.map(id => data.byId.get(id)).filter(Boolean);
    const files = [...new Set(pols.map(p => p.f))];
    PB_APP.toast(tx('Lade {n} Definitionen …', { n: pols.length }));
    await Promise.all(files.map(f => defsCache[f] ? null : fetch(`data/defs/${f}.json`).then(r => r.json()).then(d => defsCache[f] = d)));
    const used = new Set();
    const members = pols.map(p => {
      const def = defsCache[p.f][p.i];
      let ref = PB_GEN.safeName(p.n).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 50) || p.i.slice(0, 8);
      while (used.has(ref)) ref += '-' + p.i.slice(0, 4);
      used.add(ref);
      return { kind: 'builtin', defId: def.id, refId: ref, label: p.n, paramDefs: def.properties.parameters || {}, paramsJson: '{}' };
    });
    PB_APP.addToInitiative(members, meta);
    PB_APP.toast(tx('{n} Policies in die Initiative übernommen', { n: members.length }), 3500);
  }

  window.PB_CAT = { render, load };
})();
