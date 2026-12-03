/* Generator: Graph -> Azure Policy Definition / Initiative (JSON, Bicep, CLI) */
(function () {
  const G = {};

  // ---------- Hilfsfunktionen ----------
  G.splitList = function (txt) {
    if (Array.isArray(txt)) return txt;
    return String(txt || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
  };

  G.parseValue = function (raw, type) {
    const s = raw == null ? '' : String(raw);
    switch (type) {
      case 'number': { const n = Number(s); return isNaN(n) ? s : n; }
      case 'boolean': return s.trim().toLowerCase() === 'true';
      case 'array': // Listenwerte
        if (/^\s*\[\w+\(/.test(s)) return s; // Ausdruck wie [parameters('x')] / [split(…)] bleiben Text (z. B. TLS "1.2", Ports "22"); JSON-Array wird übernommen
        if (/^\s*\[/.test(s) && !/^\s*\[\w+\(/.test(s)) { try { const a = JSON.parse(s); if (Array.isArray(a)) return a; } catch (e) { /* Liste */ } }
        return G.splitList(s);
      case 'json': try { return JSON.parse(s); } catch (e) { return s; }
      default: return s;
    }
  };
  G.autoScalar = function (v) {
    if (v === 'true') return true; if (v === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    return v;
  };
  G.smartParse = function (s) {
    const t = String(s == null ? '' : s).trim();
    if (/^[\[{]/.test(t) && !/^\[\w+\(/.test(t)) { try { return JSON.parse(t); } catch (e) { /* String */ } }
    if (t === 'true' || t === 'false') return t === 'true';
    if (t === 'null') return null;
    return s;
  };
  G.paramRef = name => `[parameters('${name}')]`;

  G.safeName = function (s) {
    return String(s || '').trim().replace(/[^A-Za-z0-9\-_.]+/g, '-').replace(/^-+|-+$/g, '') || 'custom-policy';
  };

  // ---------- Graph-Zugriff ----------
  function ctx(state) {
    const byId = {}; state.nodes.forEach(n => byId[n.id] = n);
    const incoming = (id, port) => state.edges
      .filter(e => e.to === id && e.toPort === port)
      .map(e => byId[e.from]).filter(Boolean)
      .sort((a, b) => a.y - b.y);
    return { byId, incoming };
  }

  // ---------- Policy-Definition ----------
  G.buildPolicy = function (state) {
    const c = ctx(state);
    const issues = [];
    const usedParams = new Set();
    const policy = state.nodes.find(n => n.type === 'policy');
    if (!policy) return { issues: [{ level: 'error', msg: 'Kein Policy-Knoten vorhanden.' }] };
    const p = policy.data;

    function expr(node, seen) {
      seen = seen || new Set();
      if (seen.has(node.id)) { issues.push({ level: 'error', msg: 'Zirkuläre Verbindung erkannt.', nodeId: node.id }); return null; }
      seen = new Set(seen); seen.add(node.id);
      const d = node.data;
      switch (node.type) {
        case 'resourceType': {
          const types = G.splitList(d.types);
          if (!types.length) { issues.push({ level: 'error', msg: 'Ressourcentyp-Kachel ohne Typ.', nodeId: node.id }); return null; }
          if (types.length === 1) return d.negate ? { field: 'type', notEquals: types[0] } : { field: 'type', equals: types[0] };
          return d.negate ? { field: 'type', notIn: types } : { field: 'type', in: types };
        }
        case 'condition': {
          const lhsKey = d.source === 'value' ? 'value' : 'field';
          const lhs = (d.field || '').trim();
          if (!lhs) issues.push({ level: 'error', msg: 'Bedingung ohne Feld/Ausdruck.', nodeId: node.id });
          const pIn = c.incoming(node.id, 'value')[0];
          let val;
          if (pIn) { val = G.paramRef(pIn.data.name); usedParams.add(pIn.data.name); }
          else if (d.operator === 'exists') val = d.valueType === 'string' ? String(d.value) : String(d.value).toLowerCase() !== 'false';
          else {
            const op = PB_DATA.operators.find(o => o.op === d.operator);
            val = G.parseValue(d.value, op && op.array && d.valueType !== 'json' ? 'array' : d.valueType);
          }
          return { [lhsKey]: lhs, [d.operator || 'equals']: val };
        }
        case 'raw': {
          try { return JSON.parse(d.json); } catch (e) { issues.push({ level: 'error', msg: 'JSON-Kachel enthält kein gültiges JSON.', nodeId: node.id }); return null; }
        }
        case 'allOf': case 'anyOf': {
          const kids = c.incoming(node.id, 'items').map(k => expr(k, seen)).filter(Boolean);
          if (!kids.length) { issues.push({ level: 'warn', msg: tx('{t}-Kachel ohne Eingänge wird ignoriert.', { t: node.type }), nodeId: node.id }); return null; }
          return { [node.type]: kids };
        }
        case 'not': {
          const k = c.incoming(node.id, 'item')[0];
          if (!k) { issues.push({ level: 'warn', msg: 'NOT-Kachel ohne Eingang wird ignoriert.', nodeId: node.id }); return null; }
          const e = expr(k, seen); return e ? { not: e } : null;
        }
        default: return null;
      }
    }
    function combine(nodes) {
      const ex = nodes.map(n => expr(n)).filter(Boolean);
      if (!ex.length) return null;
      return ex.length === 1 ? ex[0] : { allOf: ex };
    }

    // IF
    const ifNodes = c.incoming(policy.id, 'if');
    const ifExpr = combine(ifNodes);
    if (!ifExpr) issues.push({ level: 'error', msg: 'Keine Bedingung mit „WENN“ der Policy verbunden.', nodeId: policy.id });

    // THEN
    const effNode = c.incoming(policy.id, 'then')[0];
    let then = null;
    if (!effNode) issues.push({ level: 'error', msg: 'Kein Effekt mit „DANN“ der Policy verbunden.', nodeId: policy.id });
    else then = buildEffect(effNode);

    function buildEffect(n) {
      const d = n.data; const eff = d.effect || 'Audit';
      const pIn = c.incoming(n.id, 'param')[0];
      let effectVal = eff;
      if (pIn) {
        effectVal = G.paramRef(pIn.data.name); usedParams.add(pIn.data.name);
        const av = G.splitList(pIn.data.allowedValues).map(s => s.toLowerCase());
        if (av.length && !av.includes(eff.toLowerCase())) issues.push({ level: 'warn', msg: tx('Effekt „{e}“ ist nicht in den allowedValues von Parameter „{p}“.', { e: eff, p: pIn.data.name }), nodeId: pIn.id });
        if (pIn.data.defaultValue && av.length && !av.includes(String(pIn.data.defaultValue).toLowerCase())) issues.push({ level: 'error', msg: tx('Default „{d}“ fehlt in allowedValues von „{p}“.', { d: pIn.data.defaultValue, p: pIn.data.name }), nodeId: pIn.id });
      }
      const out = { effect: effectVal };
      const exNodes = c.incoming(n.id, 'existence');
      const roles = G.splitList(d.roleDefinitionIds);
      switch (eff) {
        case 'Modify': {
          const ops = (d.operations || []).filter(o => o.field).map(o => {
            const r = { operation: o.operation || 'addOrReplace', field: o.field };
            if (o.condition) r.condition = o.condition;
            if (o.operation !== 'remove') r.value = G.smartParse(o.value);
            return r;
          });
          if (!ops.length) issues.push({ level: 'error', msg: 'Modify benötigt mindestens eine Operation.', nodeId: n.id });
          if (!roles.length) issues.push({ level: 'error', msg: 'Modify benötigt roleDefinitionIds.', nodeId: n.id });
          out.details = { roleDefinitionIds: roles };
          if (d.conflictEffect) out.details.conflictEffect = d.conflictEffect;
          out.details.operations = ops;
          break;
        }
        case 'Append': {
          const items = (d.appendItems || []).filter(o => o.field).map(o => ({ field: o.field, value: G.smartParse(o.value) }));
          if (!items.length) issues.push({ level: 'error', msg: 'Append benötigt mindestens ein Feld.', nodeId: n.id });
          out.details = items; break;
        }
        case 'AuditIfNotExists': case 'DeployIfNotExists': {
          if (!d.detailsType) issues.push({ level: 'error', msg: tx('{e}: details.type fehlt.', { e: eff }), nodeId: n.id });
          const det = { type: d.detailsType || '' };
          if (d.detailsName) det.name = d.detailsName;
          if (d.existenceScope) det.existenceScope = d.existenceScope;
          if (eff === 'AuditIfNotExists' && roles.length) det.roleDefinitionIds = roles;
          if (d.evaluationDelay) det.evaluationDelay = d.evaluationDelay;
          const ex = combine(exNodes); if (ex) det.existenceCondition = ex;
          if (eff === 'DeployIfNotExists') {
            if (!roles.length) issues.push({ level: 'error', msg: 'DeployIfNotExists benötigt roleDefinitionIds.', nodeId: n.id });
            det.roleDefinitionIds = roles;
            if (d.deploymentScope && d.deploymentScope !== 'resourceGroup') det.deploymentScope = d.deploymentScope;
            let tpl, prm;
            try { tpl = JSON.parse(d.template || '{}'); } catch (e) { tpl = {}; issues.push({ level: 'error', msg: 'Deployment-Template ist kein gültiges JSON.', nodeId: n.id }); }
            try { prm = JSON.parse(d.deployParams || '{}'); } catch (e) { prm = {}; issues.push({ level: 'error', msg: 'Deployment-Parameter sind kein gültiges JSON.', nodeId: n.id }); }
            det.deployment = Object.assign({}, d._extraDeploymentTop || {}, { properties: Object.assign({ mode: 'incremental' }, d._extraDeployment || {}, { template: tpl, parameters: prm }) });
          }
          out.details = det; break;
        }
        case 'DenyAction': {
          out.details = { actionNames: ['delete'] };
          if (d.cascadeRg) out.details.cascadeBehaviors = { resourceGroup: d.cascadeRg };
          break;
        }
        case 'Manual': out.details = { defaultState: d.defaultState || 'Unknown' }; break;
      }
      if (d._extraDetails && out.details && !Array.isArray(out.details)) Object.assign(out.details, d._extraDetails);
      else if (d._extraDetails && !out.details) out.details = Object.assign({}, d._extraDetails);
      if (exNodes.length && !/IfNotExists/.test(eff)) issues.push({ level: 'warn', msg: 'Existenzbedingung wird nur bei AuditIfNotExists/DeployIfNotExists verwendet.', nodeId: n.id });
      return out;
    }

    // Parameter
    const parameters = {};
    state.nodes.filter(n => n.type === 'parameter').forEach(n => {
      const d = n.data;
      if (!d.name) { issues.push({ level: 'error', msg: 'Parameter ohne Namen.', nodeId: n.id }); return; }
      if (parameters[d.name]) issues.push({ level: 'error', msg: tx('Parametername „{n}“ doppelt.', { n: d.name }), nodeId: n.id });
      const t = d.type || 'String';
      const jsType = { string: 'string', integer: 'number', float: 'number', boolean: 'boolean', array: 'array', object: 'json' }[t.toLowerCase()] || 'string';
      const def = { type: t, metadata: {} };
      if (d.displayName || !d._noDisplayName) def.metadata.displayName = d.displayName || d.name;
      if (d.description) def.metadata.description = d.description;
      if (d.strongType) def.metadata.strongType = d.strongType;
      if (d.assignPermissions) def.metadata.assignPermissions = true;
      if (d._extraMeta) Object.assign(def.metadata, d._extraMeta);
      let av = null;
      if (/^\s*\[/.test(d.allowedValues || '')) { try { av = JSON.parse(d.allowedValues); } catch (e) { av = null; } }
      if (!av) av = G.splitList(d.allowedValues).map(v => jsType === 'number' ? Number(v) : jsType === 'boolean' ? v === 'true' : v);
      if (av.length) def.allowedValues = av;
      if (d._hasDefault || (d.defaultValue !== undefined && d.defaultValue !== '')) def.defaultValue = G.parseValue(d.defaultValue, jsType);
      if (d._extraDef) Object.assign(def, d._extraDef);
      if (d._noMeta && !Object.keys(def.metadata).length) delete def.metadata;
      parameters[d.name] = def;
    });
    // In Feld-/Wert-Ausdrücken referenzierte Parameter
    // Deployment-Templates haben eigene Parameter → bei der Prüfung ausklammern
    const thenChk = then ? JSON.parse(JSON.stringify(then)) : null;
    if (thenChk && thenChk.details && thenChk.details.deployment && thenChk.details.deployment.properties) delete thenChk.details.deployment.properties.template;
    const allText = JSON.stringify({ ifExpr, then: thenChk });
    Object.keys(parameters).forEach(k => {
      if (allText.includes(`parameters('${k}')`)) usedParams.add(k);
      if (!usedParams.has(k)) issues.push({ level: 'warn', msg: tx('Parameter „{k}“ wird nicht verwendet.', { k }) });
    });
    (allText.match(/parameters\('([^']+)'\)/g) || []).forEach(m => {
      const k = m.slice(12, -2);
      if (!parameters[k]) issues.push({ level: 'error', msg: tx('Ausdruck verweist auf unbekannten Parameter „{k}“.', { k }) });
    });

    if (!p.displayName) issues.push({ level: 'warn', msg: 'Anzeigename fehlt.', nodeId: policy.id });
    if (Object.keys(parameters).length > 20) issues.push({ level: 'error', msg: tx('{n} Parameter – Azure erlaubt höchstens 20 je Policy Definition.', { n: Object.keys(parameters).length }) });

    const props = {
      displayName: p.displayName || 'Custom Policy',
      policyType: 'Custom',
      mode: p.mode || 'All',
      description: p.description || '',
      metadata: Object.assign({ category: p.category || 'General', version: p.version || '1.0.0' }, p._extraMeta || {}),
      parameters,
      policyRule: { if: ifExpr || {}, then: then || { effect: 'Audit' } }
    };
    const name = G.safeName(p.name || p.displayName);
    return {
      name, props, issues,
      rest: { name, type: 'Microsoft.Authorization/policyDefinitions', properties: props },
      portal: { mode: props.mode, parameters, policyRule: props.policyRule }
    };
  };

  // ---------- Bicep ----------
  const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
  function bStr(s) { return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\$\{/g, '\\${').replace(/\n/g, '\\n') + "'"; }
  G.toBicep = function toBicep(v, ind) {
    ind = ind || '';
    const nx = ind + '  ';
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'string') return bStr(v);
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) {
      if (!v.length) return '[]';
      return '[\n' + v.map(x => nx + toBicep(x, nx)).join('\n') + '\n' + ind + ']';
    }
    const keys = Object.keys(v);
    if (!keys.length) return '{}';
    return '{\n' + keys.map(k => nx + (IDENT.test(k) ? k : bStr(k)) + ': ' + toBicep(v[k], nx)).join('\n') + '\n' + ind + '}';
  };
  function bicepIdent(name) { let s = String(name).replace(/[^A-Za-z0-9_]/g, '_'); if (!/^[A-Za-z_]/.test(s)) s = 'p_' + s; return s; }

  G.policyBicep = function (res, scope) {
    scope = scope || 'managementGroup';
    return `// Azure Policy Definition – ${tx('erzeugt mit Policy Builder')}
// ${tx('Bereitstellen (Management Group)')}:
//   az deployment mg create --management-group-id <mg-id> --location westeurope --template-file ${res.name}.bicep
// ${tx("Bereitstellen (Subscription): targetScope = 'subscription' setzen und")}
//   az deployment sub create --location westeurope --template-file ${res.name}.bicep
targetScope = '${scope}'

resource policyDefinition 'Microsoft.Authorization/policyDefinitions@2023-04-01' = {
  name: ${bStr(res.name)}
  properties: ${G.toBicep(res.props, '  ')}
}

output policyDefinitionId string = policyDefinition.id
`;
  };

  G.policyCli = function (res) {
    const n = res.name, p = res.props;
    const q = s => '"' + String(s).replace(/"/g, '\\"') + '"';
    return `# Azure CLI – ${tx('Dateien „{a}“ und „{b}“ herunterladen (Buttons oben)', { a: n + '.rules.json', b: n + '.params.json' })}
# Management Group:
az policy definition create \\
  --name ${q(n)} \\
  --display-name ${q(p.displayName)} \\
  --description ${q(p.description)} \\
  --mode ${p.mode} \\
  --metadata category=${q(p.metadata.category)} version=${q(p.metadata.version)} \\
  --rules ${n}.rules.json \\
  --params ${n}.params.json \\
  --management-group <mg-id>      # ${tx('oder')}: --subscription <subscription-id>

# PowerShell (${tx('Az-Modul')}):
# New-AzPolicyDefinition -Name '${n}' -DisplayName '${String(p.displayName).replace(/'/g, "''")}' \`
#   -Mode ${p.mode} -Policy ./${n}.rules.json -Parameter ./${n}.params.json \`
#   -Metadata '{"category":"${p.metadata.category}","version":"${p.metadata.version}"}' -ManagementGroupName <mg-id>
`;
  };

  // ---------- Initiative ----------
  G.buildInitiative = function (ini, library) {
    const issues = [];
    const prefix = ini.scopeType === 'subscription'
      ? `/subscriptions/${ini.scopeId || '<subscription-id>'}`
      : `/providers/Microsoft.Management/managementGroups/${ini.scopeId || '<mg-id>'}`;
    const parameters = JSON.parse(JSON.stringify(ini._params || {})); const refs = []; const customDefs = [];
    const refIds = new Set();
    (ini.members || []).forEach((m, i) => {
      let refId = G.safeName(m.refId || ('policy' + (i + 1)));
      if (refIds.has(refId)) { issues.push({ level: 'error', msg: tx('Referenz-ID „{r}“ doppelt.', { r: refId }) }); }
      refIds.add(refId);
      if (m.kind === 'custom') {
        const lib = library.find(l => l.id === m.libId);
        if (!lib) { issues.push({ level: 'error', msg: 'Verweis auf gelöschte Bibliotheks-Policy.' }); return; }
        const def = lib.definition;
        customDefs.push(def);
        const pv = {};
        Object.entries(def.properties.parameters || {}).forEach(([k, v]) => {
          const ik = (refId + '_' + k).replace(/[^A-Za-z0-9_]/g, '_');
          parameters[ik] = JSON.parse(JSON.stringify(v));
          parameters[ik].metadata = Object.assign({}, v.metadata, { displayName: `${def.properties.displayName}: ${(v.metadata && v.metadata.displayName) || k}` });
          pv[k] = { value: G.paramRef(ik) };
        });
        refs.push({ policyDefinitionReferenceId: refId, policyDefinitionId: `${prefix}/providers/Microsoft.Authorization/policyDefinitions/${def.name}`, parameters: pv, _custom: def.name });
      } else {
        let pv = {};
        if (m.paramDefs) Object.entries(m.paramDefs).forEach(([k, v]) => { // Built-in aus dem Katalog: Parameter durchreichen
          const ik = (refId + '_' + k).replace(/[^A-Za-z0-9_]/g, '_');
          parameters[ik] = JSON.parse(JSON.stringify(v));
          parameters[ik].metadata = Object.assign({}, v.metadata, { displayName: `${m.label || refId}: ${(v.metadata && v.metadata.displayName) || k}` });
          pv[k] = { value: G.paramRef(ik) };
        });
        try { pv = Object.assign(pv, JSON.parse(m.paramsJson || '{}')); } catch (e) { issues.push({ level: 'error', msg: tx('Parameter-JSON von „{r}“ ungültig.', { r: refId }) }); }
        if (!m.defId) issues.push({ level: 'error', msg: tx('Policy-ID von „{r}“ fehlt.', { r: refId }) });
        refs.push({ policyDefinitionReferenceId: refId, policyDefinitionId: m.defId || '', parameters: pv });
      }
    });
    if (!refs.length) issues.push({ level: 'error', msg: 'Initiative enthält keine Policies.' });
    if (Object.keys(parameters).length > 400) issues.push({ level: 'error', msg: tx('{n} Parameter – Azure erlaubt höchstens 400 je Initiative. Weniger Policies auswählen oder aufteilen.', { n: Object.keys(parameters).length }) });
    if (refs.length > 1000) issues.push({ level: 'error', msg: 'Mehr als 1.000 Policies – Azure-Limit je Initiative überschritten.' });
    if (!ini.displayName) issues.push({ level: 'warn', msg: 'Anzeigename der Initiative fehlt.' });
    const name = G.safeName(ini.name || ini.displayName || 'custom-initiative');
    const clean = refs.map(r => { const c = Object.assign({}, r); delete c._custom; return c; });
    const props = {
      displayName: ini.displayName || 'Custom Initiative',
      policyType: 'Custom',
      description: ini.description || '',
      metadata: { category: ini.category || 'General', version: ini.version || '1.0.0' },
      parameters,
      policyDefinitions: clean
    };
    return { name, props, refs, customDefs, issues, prefix,
      rest: { name, type: 'Microsoft.Authorization/policySetDefinitions', properties: props } };
  };

  G.initiativeBicep = function (res) {
    let out = `// Azure Policy Initiative – ${tx('erzeugt mit Policy Builder')}
// ${tx('Bereitstellen')}: az deployment mg create --management-group-id <mg-id> --location westeurope --template-file ${res.name}.bicep
targetScope = 'managementGroup'
`;
    const symbols = {};
    res.customDefs.forEach(def => {
      const sym = 'def_' + bicepIdent(def.name); symbols[def.name] = sym;
      out += `
resource ${sym} 'Microsoft.Authorization/policyDefinitions@2023-04-01' = {
  name: ${bStr(def.name)}
  properties: ${G.toBicep(def.properties, '  ')}
}
`;
    });
    // policyDefinitions mit Symbol-Referenzen
    const items = res.refs.map(r => {
      const idExpr = r._custom ? `${symbols[r._custom]}.id` : bStr(r.policyDefinitionId);
      return `      {
        policyDefinitionReferenceId: ${bStr(r.policyDefinitionReferenceId)}
        policyDefinitionId: ${idExpr}
        parameters: ${G.toBicep(r.parameters, '        ')}
      }`;
    }).join('\n');
    const p = Object.assign({}, res.props); delete p.policyDefinitions;
    const head = G.toBicep(p, '  ').replace(/\n  }$/, '');
    out += `
resource initiative 'Microsoft.Authorization/policySetDefinitions@2023-04-01' = {
  name: ${bStr(res.name)}
  properties: ${head}
    policyDefinitions: [
${items}
    ]
  }
}

output initiativeId string = initiative.id
`;
    return out;
  };

  G.initiativeCli = function (res) {
    const q = s => '"' + String(s).replace(/"/g, '\\"') + '"';
    let s = `# Azure CLI – ${tx('zuerst die enthaltenen Custom Policies anlegen, dann die Initiative.')}\n`;
    res.customDefs.forEach(d => {
      s += `az policy definition create --name ${q(d.name)} --display-name ${q(d.properties.displayName)} --mode ${d.properties.mode} --rules ${d.name}.rules.json --params ${d.name}.params.json --management-group <mg-id>\n`;
    });
    s += `\n# Initiative (${tx('Dateien „{a}“ und „{b}“ herunterladen', { a: res.name + '.definitions.json', b: res.name + '.params.json' })}):
az policy set-definition create \\
  --name ${q(res.name)} \\
  --display-name ${q(res.props.displayName)} \\
  --description ${q(res.props.description)} \\
  --metadata category=${q(res.props.metadata.category)} version=${q(res.props.metadata.version)} \\
  --definitions ${res.name}.definitions.json \\
  --params ${res.name}.params.json \\
  --management-group <mg-id>
`;
    return s;
  };

  window.PB_GEN = G;
})();
