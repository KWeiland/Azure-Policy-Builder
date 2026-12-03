/* Assistent: typische Policies per Formular erzeugen → Kacheln auf der Fläche */
(function () {
  const D = PB_DATA;
  const RT_OPTS = D.resourceTypes.map(r => [r.type, tx(r.label)]);
  const typesWith = alias => D.resourceTypes.filter(r => r.aliases.includes(alias)).map(r => [r.type, tx(r.label)]);
  const list = s => String(s || '').split(/[\n,;]+/).map(x => x.trim()).filter(Boolean);
  const tagField = (v) => v.tagParam ? "[concat('tags[', parameters('tagName'), ']')]" : `tags['${v.tagName}']`;

  // ---------- Graph-Helfer ----------
  function graph(policy) {
    const s = { nodes: [], edges: [] }; let i = 0;
    const add = (type, data) => { const id = 'w' + (i++); s.nodes.push({ id, type, x: 0, y: 0, data }); return id; };
    const link = (from, to, toPort) => s.edges.push({ from, to, toPort });
    const p = add('policy', Object.assign({ version: '1.0.0', category: 'General', mode: 'Indexed' }, policy));
    const g = { s, add, link, p };
    g.cond = data => add('condition', Object.assign({ source: 'field', valueType: 'string', value: '' }, data));
    g.type = types => add('resourceType', { types: [].concat(types).join('\n'), negate: false });
    g.group = (ids, kind, target, port) => {
      ids = ids.filter(Boolean);
      if (ids.length === 1) { link(ids[0], target, port); return ids[0]; }
      const l = add(kind || 'allOf', {}); ids.forEach(x => link(x, l, 'items')); link(l, target, port); return l;
    };
    g.logic = (ids, kind) => { const l = add(kind, {}); ids.forEach(x => link(x, l, kind === 'not' ? 'item' : 'items')); return l; };
    g.param = (data) => add('parameter', Object.assign({ type: 'String', description: '', defaultValue: '' }, data));
    g.effect = (v, allowed, extra) => {
      const e = add('effect', Object.assign({ effect: v.effect }, extra || {})); link(e, p, 'then');
      if (v.effectParam) {
        const av = [...new Set([...allowed, 'Disabled'])];
        link(g.param({ name: 'effect', displayName: tx('Effekt'), description: tx('Effekt der Policy'), allowedValues: av.join(', '), defaultValue: v.effect }), e, 'param');
      }
      return e;
    };
    return g;
  }

  // ---------- Szenarien ----------
  const SC = [
    {
      id: 'naming', icon: 'text', title: 'Namenskonvention erzwingen', desc: 'Ressourcen blockieren, deren Name nicht zum Schema passt – ohne Regex.',
      effects: ['Deny', 'Audit'], name: 'Namenskonvention',
      fields: [
        { key: 'types', type: 'checks', label: 'Für welche Ressourcentypen?', sub: 'nichts gewählt = alle', options: RT_OPTS, def: ['Microsoft.Storage/storageAccounts'] },
        { key: 'pattern', type: 'pattern', label: 'Namensschema', def: { ci: true, segments: [{ kind: 'text', value: 'st' }, { kind: 'choice', value: 'prod, dev, test' }, { kind: 'rest', value: '' }] } }
      ],
      build(v) {
        const g = graph({ displayName: v.displayName, description: tx('Erzwingt das Namensschema: ') + PB_PAT.expand(v.pattern).map(x => x.example).slice(0, 3).join(', '), category: 'General', mode: 'All' });
        const conds = PB_PAT.conditions(v.pattern, 'name', true).map(c => g.cond(c));
        const ids = [v.types.length ? g.type(v.types) : null, ...conds];
        g.group(ids, 'allOf', g.p, 'if');
        g.effect(v, this.effects);
        return g.s;
      }
    },
    {
      id: 'types', icon: 'box', title: 'Ressourcentypen erlauben / verbieten', desc: 'Nur bestimmte Typen zulassen oder bestimmte sperren.',
      effects: ['Deny', 'Audit'], name: 'Ressourcentypen einschränken',
      fields: [
        { key: 'mode', type: 'select', label: 'Regel', options: [['deny', 'Diese Typen VERBIETEN'], ['allow', 'NUR diese Typen erlauben']], def: 'deny' },
        { key: 'types', type: 'list', label: 'Ressourcentypen', suggest: D.resourceTypes.map(r => r.type), def: 'Microsoft.Network/publicIPAddresses' },
        { key: 'asParam', type: 'bool', label: 'Liste bei Zuweisung anpassbar (Parameter)', def: true }
      ],
      build(v) {
        const g = graph({ displayName: v.displayName, description: '', mode: 'Indexed' });
        const c = g.cond({ field: 'type', operator: v.mode === 'allow' ? 'notIn' : 'in', valueType: 'array', value: list(v.types).join(', ') });
        if (v.asParam) g.link(g.param({ name: v.mode === 'allow' ? 'listOfResourceTypesAllowed' : 'listOfResourceTypesNotAllowed', type: 'Array', displayName: v.mode === 'allow' ? 'Erlaubte Ressourcentypen' : 'Verbotene Ressourcentypen', strongType: 'resourceTypes', defaultValue: list(v.types).join(', ') }), c, 'value');
        g.link(c, g.p, 'if'); g.effect(v, this.effects); return g.s;
      }
    },
    {
      id: 'locations', icon: 'globe', title: 'Erlaubte Standorte', desc: 'Nur freigegebene Azure-Regionen zulassen.',
      effects: ['Deny', 'Audit'], name: 'Erlaubte Standorte',
      fields: [
        { key: 'target', type: 'select', label: 'Gilt für', options: [['resources', 'Ressourcen'], ['rg', 'Ressourcengruppen']], def: 'resources' },
        { key: 'regions', type: 'checks', label: 'Erlaubte Regionen', options: D.regions.filter(r => r !== 'global').map(r => [r, r]), def: ['westeurope', 'germanywestcentral'] },
        { key: 'asParam', type: 'bool', label: 'Regionen bei Zuweisung anpassbar (Parameter)', def: true }
      ],
      build(v) {
        const rg = v.target === 'rg';
        const g = graph({ displayName: v.displayName, mode: rg ? 'All' : 'Indexed' });
        const c = g.cond({ field: 'location', operator: 'notIn', valueType: 'array', value: v.regions.join(', ') });
        if (v.asParam) g.link(g.param({ name: 'listOfAllowedLocations', type: 'Array', displayName: tx('Erlaubte Standorte'), strongType: 'location', defaultValue: v.regions.join(', ') }), c, 'value');
        const ids = [c];
        if (rg) ids.unshift(g.type('Microsoft.Resources/subscriptions/resourceGroups'));
        else ids.push(g.cond({ field: 'location', operator: 'notEquals', value: 'global' }));
        g.group(ids, 'allOf', g.p, 'if'); g.effect(v, this.effects); return g.s;
      }
    },
    {
      id: 'requireTag', icon: 'tag', title: 'Pflicht-Tag', desc: 'Tag muss vorhanden sein – optional nur mit erlaubten Werten oder automatisch gesetzt.',
      effects: ['Deny', 'Audit', 'Modify'], name: 'Pflicht-Tag',
      fields: [
        { key: 'tagName', type: 'text', label: 'Tag-Name', def: 'CostCenter' },
        { key: 'allowed', type: 'list', label: 'Erlaubte Werte', sub: 'leer = beliebiger Wert', def: '' },
        { key: 'defaultValue', type: 'text', label: 'Standardwert (nur bei Effekt Modify)', def: 'unbekannt' },
        { key: 'target', type: 'select', label: 'Gilt für', options: [['resources', 'Ressourcen'], ['rg', 'Ressourcengruppen']], def: 'resources' },
        { key: 'tagParam', type: 'bool', label: 'Tag-Name bei Zuweisung anpassbar (Parameter)', def: true }
      ],
      build(v) {
        const rg = v.target === 'rg';
        const g = graph({ displayName: v.displayName, category: 'Tags', mode: rg ? 'All' : 'Indexed' });
        if (v.tagParam) g.param({ name: 'tagName', displayName: tx('Tag-Name'), defaultValue: v.tagName });
        const f = tagField(v);
        const missing = g.cond({ field: f, operator: 'exists', valueType: 'boolean', value: 'false' });
        let cond = missing;
        const allowed = list(v.allowed);
        if (allowed.length && v.effect !== 'Modify') cond = g.logic([missing, g.cond({ field: f, operator: 'notIn', valueType: 'array', value: allowed.join(', ') })], 'anyOf');
        g.group([rg ? g.type('Microsoft.Resources/subscriptions/resourceGroups') : null, cond], 'allOf', g.p, 'if');
        const extra = v.effect === 'Modify' ? { roleDefinitionIds: D.roles[1].id, operations: [{ operation: 'add', field: f, value: v.defaultValue }] } : {};
        g.effect(v, v.effect === 'Modify' ? ['Modify'] : ['Deny', 'Audit'], extra);
        return g.s;
      }
    },
    {
      id: 'inheritTag', icon: 'layers', title: 'Tag vererben', desc: 'Tag von Ressourcengruppe oder Subscription automatisch übernehmen (Modify).',
      effects: ['Modify'], name: 'Tag vererben',
      fields: [
        { key: 'tagName', type: 'text', label: 'Tag-Name', def: 'CostCenter' },
        { key: 'source', type: 'select', label: 'Quelle', options: [['resourceGroup', 'Ressourcengruppe'], ['subscription', 'Subscription']], def: 'resourceGroup' },
        { key: 'overwrite', type: 'bool', label: 'Abweichende Werte überschreiben', def: true },
        { key: 'tagParam', type: 'bool', label: 'Tag-Name bei Zuweisung anpassbar (Parameter)', def: true }
      ],
      build(v) {
        const g = graph({ displayName: v.displayName, category: 'Tags', mode: 'Indexed' });
        if (v.tagParam) g.param({ name: 'tagName', displayName: tx('Tag-Name'), defaultValue: v.tagName });
        const f = tagField(v);
        const src = v.tagParam ? `[${v.source}().tags[parameters('tagName')]]` : `[${v.source}().tags['${v.tagName}']]`;
        const c1 = v.overwrite ? g.cond({ field: f, operator: 'notEquals', value: src }) : g.cond({ field: f, operator: 'exists', valueType: 'boolean', value: 'false' });
        const c2 = g.cond({ source: 'value', field: src, operator: 'notEquals', value: '' });
        g.group([c1, c2], 'allOf', g.p, 'if');
        g.effect(v, ['Modify'], { roleDefinitionIds: D.roles[1].id, operations: [{ operation: v.overwrite ? 'addOrReplace' : 'add', field: f, value: src }] });
        return g.s;
      }
    },
    {
      id: 'sku', icon: 'stack', title: 'Erlaubte SKUs / Größen', desc: 'Nur bestimmte SKUs (z. B. VM-Größen, Storage-Redundanz) zulassen.',
      effects: ['Deny', 'Audit'], name: 'Erlaubte SKUs',
      fields: [
        { key: 'rtype', type: 'select', label: 'Ressourcentyp', options: typesWith('sku.name'), def: 'Microsoft.Storage/storageAccounts' },
        { key: 'skus', type: 'list', label: 'Erlaubte SKUs', suggest: ['Standard_LRS', 'Standard_ZRS', 'Standard_GRS', 'Standard_B2s', 'Standard_D2s_v5', 'Standard_D4s_v5', 'Standard', 'Premium'], def: 'Standard_LRS, Standard_ZRS' },
        { key: 'asParam', type: 'bool', label: 'Liste bei Zuweisung anpassbar (Parameter)', def: true }
      ],
      build(v) {
        const rt = D.resourceTypes.find(r => r.type === v.rtype);
        const g = graph({ displayName: v.displayName, mode: 'Indexed', category: v.rtype.split('/')[0].replace('Microsoft.', '') });
        const c = g.cond({ field: D.aliasFor(rt, 'sku.name'), operator: 'notIn', valueType: 'array', value: list(v.skus).join(', ') });
        if (v.asParam) g.link(g.param({ name: 'listOfAllowedSKUs', type: 'Array', displayName: tx('Erlaubte SKUs'), defaultValue: list(v.skus).join(', ') }), c, 'value');
        g.group([g.type(v.rtype), c], 'allOf', g.p, 'if'); g.effect(v, this.effects); return g.s;
      }
    },
    {
      id: 'public', icon: 'lock', title: 'Öffentlichen Netzwerkzugriff verbieten', desc: 'publicNetworkAccess muss „Disabled“ sein.',
      effects: ['Deny', 'Audit'], name: 'Kein öffentlicher Netzwerkzugriff',
      fields: [{ key: 'types', type: 'checks', label: 'Ressourcentypen', options: typesWith('publicNetworkAccess'), def: ['Microsoft.Storage/storageAccounts', 'Microsoft.KeyVault/vaults'] }],
      build(v) {
        const g = graph({ displayName: v.displayName, category: 'Network', mode: 'Indexed' });
        const per = v.types.map(t => {
          const rt = D.resourceTypes.find(r => r.type === t);
          // Bevorzugt die verifizierte Prüfung aus der Wissensbasis (z. B. Storage: Disabled ODER SecuredByPerimeter)
          const ch = (D.checks[t] || []).find(x => /öffentlicher Netzwerkzugriff/.test(x.label) && x.conds.length === 1);
          const cd = ch ? ch.conds[0] : { field: 'publicNetworkAccess', operator: 'notEquals', value: 'Disabled', valueType: 'string' };
          return g.logic([g.type(t), g.cond({ field: cd.abs ? cd.field : D.aliasFor(rt, cd.field), operator: cd.operator, valueType: cd.valueType, value: cd.value })], 'allOf');
        });
        g.group(per, 'anyOf', g.p, 'if'); g.effect(v, this.effects); return g.s;
      }
    },
    {
      id: 'tls', icon: 'shield', title: 'Minimale TLS-Version', desc: 'Veraltete TLS-Versionen bei Storage und SQL verhindern.',
      effects: ['Deny', 'Audit'], name: 'Mindestens TLS 1.2',
      fields: [{ key: 'types', type: 'checks', label: 'Dienste', options: [['storage', 'Speicherkonten'], ['sql', 'SQL Server']], def: ['storage', 'sql'] }],
      build(v) {
        const g = graph({ displayName: v.displayName, category: 'Security Center', mode: 'Indexed' });
        const per = [];
        if (v.types.includes('storage')) per.push(g.logic([g.type('Microsoft.Storage/storageAccounts'), g.cond({ field: 'Microsoft.Storage/storageAccounts/minimumTlsVersion', operator: 'notEquals', value: 'TLS1_2' })], 'allOf'));
        if (v.types.includes('sql')) per.push(g.logic([g.type('Microsoft.Sql/servers'), g.cond({ field: 'Microsoft.Sql/servers/minimalTlsVersion', operator: 'notIn', valueType: 'array', value: '1.2, 1.3' })], 'allOf'));
        g.group(per, 'anyOf', g.p, 'if'); g.effect(v, this.effects); return g.s;
      }
    },
    {
      id: 'property', icon: 'settings', title: 'Eigenschaft erzwingen', desc: 'Eine beliebige Einstellung eines Ressourcentyps vorschreiben oder verbieten.',
      effects: ['Deny', 'Audit'], name: 'Einstellung erzwingen',
      fields: [
        { key: 'rtype', type: 'select', label: 'Ressourcentyp', options: D.resourceTypes.filter(r => r.aliases.length).map(r => [r.type, tx(r.label)]), def: 'Microsoft.Storage/storageAccounts', rerender: true },
        { key: 'alias', type: 'select', label: 'Eigenschaft', options: v => D.resourceTypes.find(r => r.type === v.rtype).aliases.map(a => [a, a]), def: 'allowBlobPublicAccess', rerender: true },
        { key: 'rule', type: 'select', label: 'Regel', options: [['must', 'muss diesen Wert haben'], ['mustNot', 'darf diesen Wert NICHT haben'], ['exists', 'muss gesetzt sein']], def: 'must' },
        { key: 'value', type: 'text', label: 'Wert', suggest: v => { const h = D.valueHints.find(x => x.match.test(v.alias || '')); return h && h.values ? h.values : []; }, def: 'false' }
      ],
      build(v) {
        const rt = D.resourceTypes.find(r => r.type === v.rtype);
        const g = graph({ displayName: v.displayName, mode: D.modeFor([v.rtype]), category: D.categoryFor(v.rtype) });
        const f = D.aliasFor(rt, v.alias);
        const isBool = /^(true|false)$/i.test(v.value);
        const c = v.rule === 'exists' ? g.cond({ field: f, operator: 'exists', valueType: 'boolean', value: 'false' })
          : g.cond({ field: f, operator: v.rule === 'must' ? 'notEquals' : 'equals', valueType: isBool ? 'boolean' : 'string', value: v.value });
        g.group([g.type(v.rtype), c], 'allOf', g.p, 'if'); g.effect(v, this.effects); return g.s;
      }
    },
    {
      id: 'denyDelete', icon: 'ban', title: 'Löschen verhindern', desc: 'Ressourcen mit einem bestimmten Tag können nicht gelöscht werden (DenyAction).',
      effects: ['DenyAction'], name: 'Löschen geschützter Ressourcen verhindern',
      fields: [
        { key: 'tagName', type: 'text', label: 'Tag-Name', def: 'Protected' },
        { key: 'tagValue', type: 'text', label: 'Tag-Wert', def: 'true' },
        { key: 'cascade', type: 'bool', label: 'Auch das Löschen der Ressourcengruppe blockieren', def: true }
      ],
      build(v) {
        const g = graph({ displayName: v.displayName, mode: 'Indexed' });
        g.link(g.cond({ field: `tags['${v.tagName}']`, operator: 'equals', value: v.tagValue }), g.p, 'if');
        g.effect(Object.assign({}, v, { effectParam: false }), ['DenyAction'], { cascadeRg: v.cascade ? 'deny' : '' });
        return g.s;
      }
    },
    {
      id: 'diag', icon: 'activity', title: 'Diagnoseeinstellungen prüfen', desc: 'Meldet Ressourcen ohne Diagnoseeinstellungen (AuditIfNotExists).',
      effects: ['AuditIfNotExists'], name: 'Diagnoseeinstellungen müssen aktiviert sein',
      fields: [
        { key: 'types', type: 'checks', label: 'Ressourcentypen', options: RT_OPTS.filter(o => !/resourceGroups|securityRules/.test(o[0])), def: ['Microsoft.KeyVault/vaults'] },
        { key: 'workspace', type: 'bool', label: 'Muss an einen Log Analytics Workspace senden', def: true }
      ],
      build(v) {
        const g = graph({ displayName: v.displayName, category: 'Monitoring', mode: 'Indexed' });
        g.link(g.type(v.types), g.p, 'if');
        const e = g.effect(v, ['AuditIfNotExists'], { detailsType: 'Microsoft.Insights/diagnosticSettings' });
        if (v.workspace) g.link(g.cond({ field: 'Microsoft.Insights/diagnosticSettings/workspaceId', operator: 'exists', valueType: 'boolean', value: 'true' }), e, 'existence');
        return g.s;
      }
    }
  ];

  // ---------- UI ----------
  let current = SC[0];
  const values = {};
  function valuesFor(sc) {
    if (!values[sc.id]) {
      const v = { displayName: tx(sc.name), effect: sc.effects[0], effectParam: true };
      sc.fields.forEach(f => v[f.key] = JSON.parse(JSON.stringify(f.def === undefined ? '' : f.def)));
      values[sc.id] = v;
    }
    return values[sc.id];
  }

  function open() {
    const { el, openModal } = PB_APP;
    const body = el('div', { class: 'wiz' });
    const nav = el('div', { class: 'wiz-nav' });
    const form = el('div', { class: 'wiz-form' });
    body.append(nav, form);
    function drawNav() {
      nav.innerHTML = '';
      SC.forEach(sc => nav.append(el('button', { class: 'wiz-item' + (sc === current ? ' active' : ''), onclick: () => { current = sc; drawNav(); drawForm(); } },
        el('span', { class: 'wiz-ic', html: PB_ICON(sc.icon) }), el('span', null, el('b', null, tx(sc.title)), el('small', null, tx(sc.desc))))));
    }
    function drawForm() {
      const sc = current, v = valuesFor(sc);
      form.innerHTML = '';
      form.append(el('h3', null, tx(sc.title)), el('p', { class: 'hint' }, tx(sc.desc)));
      sc.fields.forEach(f => form.append(fieldUI(f, v)));
      form.append(el('hr'));
      const dn = el('input', { value: v.displayName, oninput: ev => v.displayName = ev.target.value });
      form.append(PB_APP.F('Anzeigename der Policy', dn));
      if (sc.effects[0] !== 'DenyAction') {
        const es = el('select', { onchange: ev => { v.effect = ev.target.value; } }, ...sc.effects.map(e => el('option', { value: e, selected: v.effect === e }, e)));
        form.append(el('div', { class: 'row' }, PB_APP.F('Effekt', es), el('label', { class: 'check fix', style: 'margin-top:14px' }, el('input', { type: 'checkbox', checked: v.effectParam, onchange: ev => v.effectParam = ev.target.checked }), 'bei Zuweisung wählbar')));
      }
    }
    function fieldUI(f, v) {
      const el = PB_APP.el;
      const opts = typeof f.options === 'function' ? f.options(v) : f.options;
      let ctl;
      if (f.type === 'text' || f.type === 'list') {
        ctl = f.type === 'list' ? el('textarea', { rows: 3 }) : el('input');
        ctl.value = v[f.key] || '';
        ctl.oninput = ev => v[f.key] = ev.target.value;
        const sugg = typeof f.suggest === 'function' ? f.suggest(v) : f.suggest;
        if (sugg && sugg.length) {
          const wrap = el('div', null, ctl, el('div', { class: 'chips', style: 'margin-top:4px' }, ...sugg.map(s => el('button', { class: 'chip-b', onclick: () => {
            if (f.type === 'list') { const cur = list(v[f.key]); if (!cur.includes(s)) cur.push(s); v[f.key] = cur.join(', '); } else v[f.key] = s;
            ctl.value = v[f.key];
          } }, s))));
          ctl = wrap;
        }
      } else if (f.type === 'select') {
        if (!opts.some(o => o[0] === v[f.key])) v[f.key] = opts[0] && opts[0][0];
        ctl = el('select', { onchange: ev => { v[f.key] = ev.target.value; if (f.rerender) drawForm(); } }, ...opts.map(([k, l]) => el('option', { value: k, selected: v[f.key] === k }, l)));
      } else if (f.type === 'checks') {
        ctl = el('div', { class: 'wiz-checks' }, ...opts.map(([k, l]) => el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: v[f.key].includes(k), onchange: ev => {
          v[f.key] = ev.target.checked ? [...v[f.key], k] : v[f.key].filter(x => x !== k);
        } }), l)));
      } else if (f.type === 'bool') {
        return el('label', { class: 'check', style: 'margin-bottom:10px' }, el('input', { type: 'checkbox', checked: v[f.key], onchange: ev => v[f.key] = ev.target.checked }), f.label);
      } else if (f.type === 'pattern') {
        ctl = el('div'); PB_PAT.builder(ctl, v[f.key]);
      }
      return PB_APP.F(f.label, ctl, f.sub);
    }
    drawNav(); drawForm();
    openModal('Assistent – Policy aus Vorlage erzeugen', body, [
      ['Abbrechen', null],
      ['Policy erstellen', () => {
        const v = valuesFor(current);
        if (current.fields.some(f => f.type === 'checks' && !v[f.key].length && f.key !== 'types') || (current.id !== 'naming' && current.fields.some(f => f.key === 'types' && f.type === 'checks' && !v.types.length))) { alert('Bitte mindestens einen Eintrag auswählen.'); return false; }
        if (current.id === 'naming' && !PB_PAT.expand(v.pattern).length) { alert('Bitte ein Namensschema anlegen.'); return false; }
        const s = current.build(v);
        s.nodes[0].data.name = PB_GEN.safeName(v.displayName).toLowerCase();
        PB_APP.loadState(s, { layout: true });
        PB_APP.toast(tx('Policy erzeugt – du kannst sie jetzt auf der Fläche anpassen'));
      }, 'primary']
    ]);
  }

  window.PB_WIZ = { open, scenarios: SC };
})();
