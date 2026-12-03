#!/usr/bin/env node
/* Baut den Policy-Katalog aus dem offiziellen Repo Azure/azure-policy (MIT-Lizenz).

   Repo holen (einmalig, ~60 MB):
     git clone --depth 1 --filter=blob:none --sparse https://github.com/Azure/azure-policy.git azpol
     cd azpol && git sparse-checkout set built-in-policies/policyDefinitions built-in-policies/policySetDefinitions
   Katalog bauen:
     node tools/build-catalog.js <pfad-zu-azpol>

   Ergebnis:
     data/catalog.json          – Index aller Policies + Initiativen (für Suche/Filter)
     data/defs/<kategorie>.json – vollständige Definitionen je Kategorie (werden bei Bedarf geladen)
*/
const fs = require('fs'), path = require('path'), vm = require('vm');
const repo = process.argv[2];
if (!repo) { console.error('Aufruf: node tools/build-catalog.js <pfad-zu-azure-policy-repo>'); process.exit(1); }
const proj = path.join(__dirname, '..');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(proj, 'js', 'topics.js'), 'utf8'), ctx);
const T = ctx.PB_TOPICS;

const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : []) : [];
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch (e) { return null; } };
const slug = s => String(s || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'other';
const EFFECTS = ['Deny', 'Audit', 'Modify', 'Append', 'AuditIfNotExists', 'DeployIfNotExists', 'DenyAction', 'Disabled', 'Manual'];
const canonEff = e => EFFECTS.find(x => x.toLowerCase() === String(e).toLowerCase());
const cmpVer = (a, b) => String(a || '0').split(/[.-]/).map(Number).reduce((r, x, i) => r || (x - (Number(String(b || '0').split(/[.-]/)[i]) || 0)), 0);

function typesOf(rule) {
  const out = new Set();
  (function walkE(e) {
    if (!e || typeof e !== 'object') return;
    if (Array.isArray(e)) return e.forEach(walkE);
    if (typeof e.field === 'string' && e.field.toLowerCase() === 'type') {
      [e.equals, e.in, e.like].flat().forEach(v => typeof v === 'string' && !v.startsWith('[') && out.add(v));
    }
    Object.values(e).forEach(walkE);
  })(rule && rule.if);
  return [...out];
}
function effectsOf(p) {
  const then = (p.policyRule || {}).then || {};
  const m = typeof then.effect === 'string' && then.effect.match(/^\[parameters\('([^']+)'\)\]$/);
  let list = [];
  if (m && p.parameters && p.parameters[m[1]]) list = p.parameters[m[1]].allowedValues || [p.parameters[m[1]].defaultValue];
  else if (then.effect) list = [then.effect];
  const out = [...new Set(list.map(canonEff).filter(Boolean))];
  const def = m && p.parameters && p.parameters[m[1]] ? canonEff(p.parameters[m[1]].defaultValue) : canonEff(then.effect);
  return { list: out, def };
}

// ---------- Policies ----------
const byName = new Map();
for (const f of walk(path.join(repo, 'built-in-policies', 'policyDefinitions'))) {
  const o = read(f); if (!o || !o.properties || !o.name) continue;
  const p = o.properties;
  if (p.policyType === 'Static') continue;                       // Regulatory-Compliance-Kontrollen (manuell)
  if ((p.metadata || {}).category === 'BuiltInPolicyTest') continue;
  const prev = byName.get(o.name);
  if (prev && cmpVer(prev.properties.metadata && prev.properties.metadata.version, p.metadata && p.metadata.version) >= 0) continue;
  byName.set(o.name, o);
}
const idx = [], defs = {};
for (const o of byName.values()) {
  const p = o.properties, m = p.metadata || {};
  const cat = m.category || 'Other';
  const types = typesOf(p.policyRule);
  const eff = effectsOf(p);
  if (eff.list.length && eff.list.every(e => e === 'Manual' || e === 'Disabled')) continue; // reine Compliance-Kontrollen
  const cls = T.classify({ category: cat, displayName: p.displayName || '', description: p.description || '', types });
  const file = slug(cat);
  idx.push({
    i: o.name, n: p.displayName, d: (p.description || '').slice(0, 400), c: cat, v: m.version || '',
    p: m.preview || /\[preview\]/i.test(p.displayName) ? 1 : 0, x: m.deprecated || /\[deprecated\]/i.test(p.displayName) ? 1 : 0,
    e: eff.list, ed: eff.def, m: p.mode, t: types.slice(0, 6), a: cls.areas, s: cls.aspects, f: file,
    k: Object.keys(p.parameters || {}).length
  });
  (defs[file] = defs[file] || {})[o.name] = { name: o.name, id: o.id || `/providers/Microsoft.Authorization/policyDefinitions/${o.name}`, properties: p };
}

// ---------- Initiativen ----------
const sets = [];
const policyIds = new Set(idx.map(x => x.i));
for (const f of walk(path.join(repo, 'built-in-policies', 'policySetDefinitions'))) {
  const o = read(f); if (!o || !o.properties || !o.name) continue;
  const p = o.properties, m = p.metadata || {};
  if (p.policyType === 'Static') continue;
  const ids = (p.policyDefinitions || []).map(r => String(r.policyDefinitionId || '').split('/').pop()).filter(id => policyIds.has(id));
  sets.push({ i: o.name, n: p.displayName, d: (p.description || '').slice(0, 300), c: m.category || 'Other', v: m.version || '',
    p: m.preview ? 1 : 0, x: m.deprecated ? 1 : 0, k: (p.policyDefinitions || []).length, ids });
}

idx.sort((a, b) => a.x - b.x || a.p - b.p || a.n.localeCompare(b.n));
sets.sort((a, b) => a.n.localeCompare(b.n));
const out = path.join(proj, 'data');
fs.mkdirSync(path.join(out, 'defs'), { recursive: true });
fs.readdirSync(path.join(out, 'defs')).forEach(f => fs.unlinkSync(path.join(out, 'defs', f)));
const built = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(out, 'catalog.json'), JSON.stringify({ built, source: 'https://github.com/Azure/azure-policy (MIT)', policies: idx, initiatives: sets }));
Object.entries(defs).forEach(([f, d]) => fs.writeFileSync(path.join(out, 'defs', f + '.json'), JSON.stringify(d)));

const areaCount = {}; idx.forEach(x => x.a.forEach(a => areaCount[a] = (areaCount[a] || 0) + 1));
console.log(`Policies: ${idx.length} (davon ${idx.filter(x => x.x).length} veraltet, ${idx.filter(x => x.p).length} Vorschau)`);
console.log(`Initiativen: ${sets.length}`);
console.log('Bereiche:', areaCount);
console.log('catalog.json:', (fs.statSync(path.join(out, 'catalog.json')).size / 1024 / 1024).toFixed(2), 'MB; defs:', Object.keys(defs).length, 'Dateien');
