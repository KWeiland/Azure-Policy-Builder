/* Erklärungen in Klartext + Vorlagen für JSON-Ausdrücke (zweisprachig über tx()) */
(function () {
  const tx = (s, v) => (window.tx ? window.tx(s, v) : s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const code = s => `<code>${esc(s)}</code>`;
  const PARAM_RE = /^\[parameters\('([^']+)'\)\]$/;

  const OPS = {
    equals: 'ist gleich', notEquals: 'ist ungleich', in: 'ist einer der Werte', notIn: 'ist keiner der Werte',
    like: 'passt auf das Muster', notLike: 'passt nicht auf das Muster',
    match: 'entspricht dem Muster', notMatch: 'entspricht nicht dem Muster',
    matchInsensitively: 'entspricht (ohne Groß-/Kleinschreibung) dem Muster', notMatchInsensitively: 'entspricht (ohne Groß-/Kleinschreibung) nicht dem Muster',
    contains: 'enthält', notContains: 'enthält nicht', containsKey: 'enthält den Schlüssel', notContainsKey: 'enthält nicht den Schlüssel',
    less: 'ist kleiner als', lessOrEquals: 'ist kleiner oder gleich', greater: 'ist größer als', greaterOrEquals: 'ist größer oder gleich'
  };
  const OP_KEYS = Object.keys(OPS).concat('exists');
  const opText = op => tx(OPS[op]);

  function fieldText(f, inCount) {
    if (typeof f !== 'string') return code(JSON.stringify(f));
    const l = f.toLowerCase();
    const fixed = { type: 'der Ressourcentyp', name: 'der Name', fullname: 'der vollständige Name', location: 'der Standort', kind: 'die Art (kind)', id: 'die Ressourcen-ID', tags: 'die Tags', 'identity.type': 'der Identitätstyp' };
    if (fixed[l]) return tx(fixed[l]);
    const m = f.match(/^tags\[['"]?([^'"\]]+)['"]?\]$/i) || f.match(/^tags\.(.+)$/i);
    if (m && !f.startsWith('[')) return tx('der Tag {x}', { x: code(m[1]) });
    if (/^\[concat\('tags\['/.test(f)) { const pm = f.match(/parameters\('([^']+)'\)/); return tx('der Tag aus Parameter {x}', { x: code(pm ? pm[1] : '?') }); }
    if (f.startsWith('[')) return tx('der Ausdruck {x}', { x: code(f) });
    if (f.includes('[*]')) return inCount ? tx('beim jeweiligen Element {x}', { x: code(f) }) : tx('<b>jedes Element</b> von {x}', { x: code(f) });
    return tx('die Eigenschaft {x}', { x: code(f) });
  }
  function valueText(v, params) {
    if (typeof v === 'string') {
      const m = v.match(PARAM_RE);
      if (m) {
        const p = params && params[m[1]];
        const dv = p && p.defaultValue !== undefined ? ` (${tx('Standard')}: ${code(JSON.stringify(p.defaultValue))})` : '';
        return tx('dem Parameter {x}', { x: code(m[1]) }) + dv;
      }
      if (v.startsWith('[')) return tx('dem Ausdruck {x}', { x: code(v) });
      return code(v);
    }
    if (Array.isArray(v)) return v.length > 8 ? `${v.slice(0, 8).map(x => code(x)).join(', ')} … (${tx('{n} Werte', { n: v.length })})` : v.map(x => code(typeof x === 'string' ? x : JSON.stringify(x))).join(', ');
    return code(JSON.stringify(v));
  }

  function leaf(e, params, inCount) {
    const lhs = e.field !== undefined ? fieldText(e.field, inCount) : e.value !== undefined ? (typeof e.value === 'string' && e.value.startsWith('[') ? tx('der Ausdruck {x}', { x: code(e.value) }) : tx('der Wert {x}', { x: code(JSON.stringify(e.value)) })) : null;
    const op = Object.keys(e).find(k => OP_KEYS.includes(k));
    if (!lhs || !op) return `${tx('Bedingung')} ${code(JSON.stringify(e))}`;
    const v = e[op];
    if (op === 'exists') {
      const yes = v === true || String(v).toLowerCase() === 'true';
      return `${cap(lhs)} ${yes ? tx('<b>ist gesetzt</b>') : tx('<b>fehlt</b>')}`;
    }
    let hint = '';
    if (/match/i.test(op)) hint = ` <span class="ex-hint">${tx('# = Ziffer, ? = Buchstabe, . = beliebiges Zeichen')}</span>`;
    if (/like/i.test(op)) hint = ` <span class="ex-hint">${tx('* = beliebige Zeichen')}</span>`;
    return `${cap(lhs)} <b>${opText(op)}</b> ${valueText(v, params)}${hint}`;
  }
  const cap = s => s.replace(/^(<[^>]+>)?([a-zäöü])/, (m, t, c) => (t || '') + c.toUpperCase());

  function expr(e, params, inCount) {
    if (!e || typeof e !== 'object') return `<li>${code(JSON.stringify(e))}</li>`;
    if (Array.isArray(e.allOf)) return `<li>${tx('<b>Alle</b> folgenden Bedingungen treffen zu:')}<ul>${e.allOf.map(x => expr(x, params, inCount)).join('')}</ul></li>`;
    if (Array.isArray(e.anyOf)) return `<li>${tx('<b>Mindestens eine</b> der folgenden Bedingungen trifft zu:')}<ul>${e.anyOf.map(x => expr(x, params, inCount)).join('')}</ul></li>`;
    if (e.not) return `<li>${tx('Folgendes trifft <b>nicht</b> zu:')}<ul>${expr(e.not, params, inCount)}</ul></li>`;
    if (e.count) {
      const c = e.count;
      const op = Object.keys(e).find(k => OP_KEYS.includes(k) && k !== 'exists');
      const src = c.field ? tx('der Elemente in {x}', { x: code(c.field) }) : tx('der Werte aus {x}', { x: valueText(c.value, params) }) + (c.name ? ` (${tx('je Wert als {x}', { x: code(`current('${c.name}')`) })})` : '');
      const where = c.where ? `${tx(', die folgende Bedingung erfüllen:')}<ul>${expr(c.where, params, true)}</ul>` : '';
      return `<li>${tx('Die <b>Anzahl</b> {src}', { src })}${where}<div>${op ? `${opText(op)} ${valueText(e[op], params)}` : ''}</div></li>`;
    }
    return `<li>${leaf(e, params, inCount)}</li>`;
  }

  const ROLE_NAMES = () => Object.fromEntries((window.PB_DATA ? PB_DATA.roles : []).map(r => [r.id.split('/').pop().toLowerCase(), r.label]));
  function roleText(ids) {
    const map = ROLE_NAMES();
    return [].concat(ids || []).map(id => { const g = String(id).split('/').pop().toLowerCase(); return map[g] ? `${map[g]}` : code(g); }).join(', ');
  }
  const EFFECT_TEXT = {
    deny: 'Die Anfrage wird <b>abgelehnt</b> – die Ressource kann so nicht erstellt oder geändert werden.',
    audit: 'Die Ressource wird als <b>nicht konform</b> gemeldet (keine Blockade).',
    disabled: 'Die Policy ist <b>deaktiviert</b> und wird nicht ausgewertet.',
    modify: 'Die Ressource wird beim Erstellen/Ändern <b>automatisch angepasst</b> (bestehende über Korrekturtasks).',
    append: 'Beim Erstellen/Ändern werden <b>Felder ergänzt</b>.',
    auditifnotexists: 'Gemeldet wird, wenn eine <b>zugehörige Ressource fehlt</b>.',
    deployifnotexists: 'Fehlt eine zugehörige Ressource, wird sie <b>automatisch bereitgestellt</b> (bestehende über Korrekturtasks).',
    denyaction: 'Die genannte <b>Aktion wird blockiert</b> (z. B. Löschen).',
    manual: 'Konformität wird <b>manuell bestätigt</b>.'
  };
  function thenText(then, params) {
    if (!then) return '';
    let eff = then.effect, effNote = '';
    const m = typeof eff === 'string' && eff.match(PARAM_RE);
    if (m) {
      const p = params && params[m[1]] || {};
      effNote = `<p>${tx('Der Effekt ist über den Parameter {x} wählbar', { x: code(m[1]) })}${p.allowedValues ? ` (${p.allowedValues.map(code).join(', ')})` : ''}${p.defaultValue ? `, ${tx('Standard')}: ${code(p.defaultValue)}` : ''}.</p>`;
      eff = p.defaultValue || (p.allowedValues || [])[0] || '';
    }
    const d = then.details;
    const k = String(eff).toLowerCase();
    let out = effNote + `<p>${EFFECT_TEXT[k] ? tx(EFFECT_TEXT[k]) : code(eff)}</p>`;
    if (k === 'modify' && d && d.operations) out += `<ul>${d.operations.map(o => `<li>${tx(o.operation === 'remove' ? 'Entfernen' : o.operation === 'add' ? 'Hinzufügen (falls nicht vorhanden)' : 'Setzen/Ersetzen')}: ${fieldText(o.field)}${o.value !== undefined ? ` = ${valueText(o.value, params)}` : ''}${o.condition ? ` <span class="ex-hint">${tx('nur wenn')} ${esc(o.condition)}</span>` : ''}</li>`).join('')}</ul>`;
    if (k === 'append' && Array.isArray(d)) out += `<ul>${d.map(o => `<li>${fieldText(o.field)} = ${valueText(o.value, params)}</li>`).join('')}</ul>`;
    if ((k === 'auditifnotexists' || k === 'deployifnotexists') && d) {
      out += `<p>${tx('Geprüft wird eine zugehörige Ressource vom Typ {x}', { x: code(d.type) })}${d.name ? ` ${tx('mit Namen {x}', { x: valueText(d.name, params) })}` : ''}${d.existenceScope === 'subscription' ? ` ${tx('in der Subscription')}` : ''}.</p>`;
      if (d.existenceCondition) out += `<p>${tx('Sie gilt nur als vorhanden, wenn:')}</p><ul>${expr(d.existenceCondition, params)}</ul>`;
      if (k === 'deployifnotexists' && d.deployment) out += `<p>${tx(d.deploymentScope === 'subscription' ? 'Bereitgestellt wird ein ARM-Template auf Subscription-Ebene.' : 'Bereitgestellt wird ein ARM-Template.')}</p>`;
    }
    if (d && d.roleDefinitionIds) out += `<p>${tx('Benötigte Rollen der Managed Identity')}: ${roleText(d.roleDefinitionIds)}.</p>`;
    if (k === 'denyaction' && d) out += `<p>${tx('Aktionen')}: ${[].concat(d.actionNames || []).map(code).join(', ')}${d.cascadeBehaviors && d.cascadeBehaviors.resourceGroup ? ` · ${tx('Löschen der Ressourcengruppe')}: ${code(d.cascadeBehaviors.resourceGroup)}` : ''}</p>`;
    return out;
  }

  const MODE_TEXT = { all: 'Ausgewertet werden alle Ressourcen, auch Ressourcengruppen und Subscriptions.', indexed: 'Ausgewertet werden nur Ressourcen, die Tags und Standort unterstützen.' };

  function policy(props) {
    props = props || {};
    const params = props.parameters || {};
    const rule = props.policyRule || {};
    let h = '';
    if (props.description) h += `<p class="ex-lead">${esc(props.description)}</p>`;
    h += `<h4>${tx('Wann greift die Policy?')}</h4><ul class="ex-tree">${expr(rule.if, params)}</ul>`;
    h += `<h4>${tx('Was passiert dann?')}</h4>${thenText(rule.then, params)}`;
    const ps = Object.entries(params);
    if (ps.length) h += `<h4>${tx('Parameter bei der Zuweisung')}</h4><ul>${ps.map(([k, v]) => `<li>${code(k)} <span class="ex-hint">${esc(v.type)}</span>${v.metadata && v.metadata.displayName ? ` – ${esc(v.metadata.displayName)}` : ''}${v.defaultValue !== undefined ? ` · ${tx('Standard')} ${code(JSON.stringify(v.defaultValue))}` : ` · <b>${tx('Pflichtangabe')}</b>`}</li>`).join('')}</ul>`;
    if (props.mode) h += `<h4>${tx('Modus')}</h4><p>${code(props.mode)} – ${tx(MODE_TEXT[String(props.mode).toLowerCase()] || 'Ressourcenanbieter-Modus (z. B. Kubernetes- oder Key-Vault-Datenebene).')}</p>`;
    return `<div class="explain">${h}</div>`;
  }
  function expression(e, params) { return `<div class="explain"><ul class="ex-tree">${expr(e, params || {})}</ul></div>`; }

  // ---------- Vorlagen für JSON-Ausdrücke (Aliase in Built-in-/ALZ-Policies geprüft) ----------
  const T = (title, group, desc, json) => ({ title, group, desc, json });
  const templates = [
    T('Name zu lang', 'Name & Ausdrücke', 'Trifft zu, wenn der Name länger als 24 Zeichen ist. <code>value</code> wertet einen Ausdruck aus statt eines Feldes.',
      { value: "[length(field('name'))]", greater: 24 }),
    T('Name nicht kleingeschrieben', 'Name & Ausdrücke', 'Vergleicht den Namen mit seiner kleingeschriebenen Form – ungleich heißt: enthält Großbuchstaben.',
      { value: "[equals(field('name'), toLower(field('name')))]", equals: false }),
    T('Präfix sicher prüfen', 'Name & Ausdrücke', 'Prüft die ersten 3 Zeichen. Das <code>if(…)</code> verhindert einen Fehler bei kürzeren Namen (substring würde sonst scheitern).',
      { value: "[if(greaterOrEquals(length(field('name')), 3), substring(field('name'), 0, 3), '')]", notEquals: 'st-' }),
    T('Standort wie Ressourcengruppe', 'Name & Ausdrücke', 'Trifft zu, wenn die Ressource in einer anderen Region liegt als ihre Ressourcengruppe.',
      { field: 'location', notEquals: '[resourceGroup().location]' }),
    T('Tag-Schlüssel vorhanden', 'Tags', 'Prüft, ob das Tag-Objekt einen bestimmten Schlüssel enthält – unabhängig vom Wert.',
      { field: 'tags', containsKey: 'CostCenter' }),
    T('Mehrere Pflicht-Tags (Liste)', 'Tags', 'Zählt, wie viele Tags aus dem Parameter <code>requiredTags</code> fehlen. <code>count.value</code> durchläuft eine Liste, <code>current(\'tag\')</code> ist das aktuelle Element. Größer 0 = mindestens ein Tag fehlt. Parameter <code>requiredTags</code> (Array) anlegen.',
      { count: { value: "[parameters('requiredTags')]", name: 'tag', where: { field: "[concat('tags[', current('tag'), ']')]", exists: false } }, greater: 0 }),
    T('Verbotene Wörter im Namen', 'Name & Ausdrücke', 'Zählt, wie viele Wörter aus der Liste im Namen vorkommen. Größer 0 = Name enthält ein verbotenes Wort.',
      { count: { value: ['test', 'temp', 'demo'], name: 'word', where: { field: 'name', contains: "[current('word')]" } }, greater: 0 }),
    T('NSG: RDP/SSH aus dem Internet', 'Arrays & count', 'Zählt in einer NSG die Regeln, die eingehend Port 22 oder 3389 von überall erlauben. <code>[*]</code> steht für jedes Element des Arrays, <code>where</code> filtert die Elemente.',
      { count: { field: 'Microsoft.Network/networkSecurityGroups/securityRules[*]', where: { allOf: [
        { field: 'Microsoft.Network/networkSecurityGroups/securityRules[*].access', equals: 'Allow' },
        { field: 'Microsoft.Network/networkSecurityGroups/securityRules[*].direction', equals: 'Inbound' },
        { field: 'Microsoft.Network/networkSecurityGroups/securityRules[*].destinationPortRange', in: ['22', '3389', '*'] },
        { field: 'Microsoft.Network/networkSecurityGroups/securityRules[*].sourceAddressPrefix', in: ['*', 'Internet', '0.0.0.0/0'] }] } }, greater: 0 }),
    T('Storage: IP-Freigaben vorhanden', 'Arrays & count', 'Zählt die IP-Regeln der Storage-Firewall. Größer 0 = es sind öffentliche IP-Adressen freigegeben.',
      { count: { field: 'Microsoft.Storage/storageAccounts/networkAcls.ipRules[*]' }, greater: 0 }),
    T('NIC mit öffentlicher IP', 'Arrays & count', 'Zählt IP-Konfigurationen einer Netzwerkkarte, die eine öffentliche IP haben.',
      { count: { field: 'Microsoft.Network/networkInterfaces/ipconfigurations[*]', where: { field: 'Microsoft.Network/networkInterfaces/ipconfigurations[*].publicIpAddress.id', exists: true } }, greater: 0 }),
    T('Alle Array-Elemente prüfen', 'Arrays & count', 'Ohne <code>count</code> muss die Bedingung für <b>jedes</b> Element gelten. Hier: keine Regel darf als Quelle „*“ haben – trifft also zu, sobald alle ungleich „*“ sind.',
      { field: 'Microsoft.Network/networkSecurityGroups/securityRules[*].sourceAddressPrefix', notEquals: '*' }),
    T('Nur ab bestimmter API-Version', 'Kontext', 'Wertet nur Anfragen ab einer API-Version aus – nützlich, wenn ältere APIs ein Feld noch nicht kennen.',
      { value: '[requestContext().apiVersion]', greaterOrEquals: '2021-01-01' }),
    T('Ausnahme für Subscriptions', 'Kontext', 'Trifft zu, wenn die aktuelle Subscription in der Ausnahmeliste steht. Meist mit NICHT kombiniert. Parameter <code>exemptSubscriptions</code> (Array) anlegen.',
      { value: '[subscription().subscriptionId]', in: "[parameters('exemptSubscriptions')]" }),
    T('Ab einem Stichtag', 'Kontext', 'Greift erst ab einem Datum – z. B. für angekündigte Regeln. <code>utcNow()</code> liefert die aktuelle Zeit.',
      { value: '[utcNow()]', greater: '2027-01-01T00:00:00Z' })
  ];

  window.PB_EXPLAIN = { policy, expression, templates };
})();
