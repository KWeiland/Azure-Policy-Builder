/* Vorlagen: fertige Graphen als Startpunkt.
   Format: nodes [{id,type,x,y,data}], edges [{from,to,toPort}] */
window.PB_TEMPLATES = [
  {
    key: 'storage-https', title: 'Speicherkonten: nur HTTPS', sub: 'Ressourcentyp + Bedingung → Deny (Effekt parametrisiert)',
    state: {
      nodes: [
        { id: 'p', type: 'policy', x: 760, y: 120, data: { name: 'storage-require-https', displayName: 'Speicherkonten müssen HTTPS erzwingen', description: 'Verhindert Speicherkonten ohne supportsHttpsTrafficOnly.', category: 'Storage', version: '1.0.0', mode: 'Indexed' } },
        { id: 'a', type: 'allOf', x: 470, y: 80, data: {} },
        { id: 'r', type: 'resourceType', x: 120, y: 40, data: { types: 'Microsoft.Storage/storageAccounts', negate: false } },
        { id: 'c', type: 'condition', x: 120, y: 190, data: { source: 'field', field: 'Microsoft.Storage/storageAccounts/supportsHttpsTrafficOnly', operator: 'notEquals', valueType: 'boolean', value: 'true' } },
        { id: 'e', type: 'effect', x: 470, y: 320, data: { effect: 'Deny' } },
        { id: 'pe', type: 'parameter', x: 120, y: 380, data: { name: 'effect', type: 'String', displayName: 'Effekt', description: 'Effekt der Policy', allowedValues: 'Audit, Deny, Disabled', defaultValue: 'Deny' } }
      ],
      edges: [{ from: 'r', to: 'a', toPort: 'items' }, { from: 'c', to: 'a', toPort: 'items' }, { from: 'a', to: 'p', toPort: 'if' }, { from: 'e', to: 'p', toPort: 'then' }, { from: 'pe', to: 'e', toPort: 'param' }]
    }
  },
  {
    key: 'require-tag', title: 'Tag erzwingen', sub: 'Tag-Name als Parameter → Deny',
    state: {
      nodes: [
        { id: 'p', type: 'policy', x: 700, y: 120, data: { name: 'require-tag', displayName: 'Tag auf Ressourcen erforderlich', description: 'Erzwingt das Vorhandensein eines Tags.', category: 'Tags', version: '1.0.0', mode: 'Indexed' } },
        { id: 'c', type: 'condition', x: 380, y: 60, data: { source: 'field', field: "[concat('tags[', parameters('tagName'), ']')]", operator: 'exists', valueType: 'boolean', value: 'false' } },
        { id: 'e', type: 'effect', x: 380, y: 260, data: { effect: 'Deny' } },
        { id: 'pt', type: 'parameter', x: 60, y: 60, data: { name: 'tagName', type: 'String', displayName: 'Tag-Name', description: 'Name des erforderlichen Tags, z. B. CostCenter', defaultValue: 'CostCenter' } }
      ],
      edges: [{ from: 'c', to: 'p', toPort: 'if' }, { from: 'e', to: 'p', toPort: 'then' }]
    }
  },
  {
    key: 'allowed-locations', title: 'Erlaubte Standorte', sub: 'location notIn [Parameter] UND nicht global → Deny',
    state: {
      nodes: [
        { id: 'p', type: 'policy', x: 760, y: 120, data: { name: 'allowed-locations-custom', displayName: 'Erlaubte Standorte (Custom)', description: 'Nur freigegebene Azure-Regionen zulassen.', category: 'General', version: '1.0.0', mode: 'Indexed' } },
        { id: 'a', type: 'allOf', x: 480, y: 100, data: {} },
        { id: 'c1', type: 'condition', x: 160, y: 40, data: { source: 'field', field: 'location', operator: 'notIn', valueType: 'array', value: '' } },
        { id: 'c2', type: 'condition', x: 160, y: 240, data: { source: 'field', field: 'location', operator: 'notEquals', valueType: 'string', value: 'global' } },
        { id: 'pl', type: 'parameter', x: -120, y: 40, data: { name: 'listOfAllowedLocations', type: 'Array', displayName: 'Erlaubte Standorte', strongType: 'location', defaultValue: 'westeurope, germanywestcentral' } },
        { id: 'e', type: 'effect', x: 480, y: 330, data: { effect: 'Deny' } }
      ],
      edges: [{ from: 'pl', to: 'c1', toPort: 'value' }, { from: 'c1', to: 'a', toPort: 'items' }, { from: 'c2', to: 'a', toPort: 'items' }, { from: 'a', to: 'p', toPort: 'if' }, { from: 'e', to: 'p', toPort: 'then' }]
    }
  },
  {
    key: 'inherit-tag', title: 'Tag von Ressourcengruppe erben', sub: 'Modify: addOrReplace aus resourceGroup().tags',
    state: {
      nodes: [
        { id: 'p', type: 'policy', x: 760, y: 120, data: { name: 'inherit-tag-from-rg', displayName: 'Tag von der Ressourcengruppe erben', description: 'Übernimmt einen Tag der Ressourcengruppe, falls er an der Ressource fehlt oder abweicht.', category: 'Tags', version: '1.0.0', mode: 'Indexed' } },
        { id: 'a', type: 'allOf', x: 480, y: 80, data: {} },
        { id: 'c1', type: 'condition', x: 140, y: 20, data: { source: 'field', field: "[concat('tags[', parameters('tagName'), ']')]", operator: 'notEquals', valueType: 'string', value: "[resourceGroup().tags[parameters('tagName')]]" } },
        { id: 'c2', type: 'condition', x: 140, y: 190, data: { source: 'value', field: "[resourceGroup().tags[parameters('tagName')]]", operator: 'notEquals', valueType: 'string', value: '' } },
        { id: 'pt', type: 'parameter', x: -150, y: 100, data: { name: 'tagName', type: 'String', displayName: 'Tag-Name', defaultValue: 'CostCenter' } },
        { id: 'e', type: 'effect', x: 480, y: 330, data: { effect: 'Modify', roleDefinitionIds: '/providers/Microsoft.Authorization/roleDefinitions/4a9ae827-6dc8-4573-8ac7-8239d42aa03f', operations: [{ operation: 'addOrReplace', field: "[concat('tags[', parameters('tagName'), ']')]", value: "[resourceGroup().tags[parameters('tagName')]]" }] } }
      ],
      edges: [{ from: 'c1', to: 'a', toPort: 'items' }, { from: 'c2', to: 'a', toPort: 'items' }, { from: 'a', to: 'p', toPort: 'if' }, { from: 'e', to: 'p', toPort: 'then' }]
    }
  },
  {
    key: 'kv-purge', title: 'Key Vault: Purge Protection', sub: 'Audit/Deny, wenn Löschschutz fehlt (anyOf)',
    state: {
      nodes: [
        { id: 'p', type: 'policy', x: 800, y: 120, data: { name: 'keyvault-purge-protection', displayName: 'Key Vaults müssen Löschschutz aktiviert haben', description: '', category: 'Key Vault', version: '1.0.0', mode: 'Indexed' } },
        { id: 'a', type: 'allOf', x: 540, y: 80, data: {} },
        { id: 'r', type: 'resourceType', x: 240, y: 0, data: { types: 'Microsoft.KeyVault/vaults' } },
        { id: 'o', type: 'anyOf', x: 300, y: 170, data: {} },
        { id: 'c1', type: 'condition', x: 0, y: 130, data: { source: 'field', field: 'Microsoft.KeyVault/vaults/enablePurgeProtection', operator: 'exists', valueType: 'boolean', value: 'false' } },
        { id: 'c2', type: 'condition', x: 0, y: 290, data: { source: 'field', field: 'Microsoft.KeyVault/vaults/enablePurgeProtection', operator: 'equals', valueType: 'boolean', value: 'false' } },
        { id: 'e', type: 'effect', x: 540, y: 330, data: { effect: 'Audit' } },
        { id: 'pe', type: 'parameter', x: 260, y: 430, data: { name: 'effect', type: 'String', displayName: 'Effekt', allowedValues: 'Audit, Deny, Disabled', defaultValue: 'Audit' } }
      ],
      edges: [{ from: 'c1', to: 'o', toPort: 'items' }, { from: 'c2', to: 'o', toPort: 'items' }, { from: 'r', to: 'a', toPort: 'items' }, { from: 'o', to: 'a', toPort: 'items' }, { from: 'a', to: 'p', toPort: 'if' }, { from: 'e', to: 'p', toPort: 'then' }, { from: 'pe', to: 'e', toPort: 'param' }]
    }
  },
  {
    key: 'deny-delete', title: 'Löschen verhindern (DenyAction)', sub: 'Ressourcen mit Tag „Protected=true“ nicht löschbar',
    state: {
      nodes: [
        { id: 'p', type: 'policy', x: 700, y: 120, data: { name: 'deny-delete-protected', displayName: 'Löschen geschützter Ressourcen verhindern', description: '', category: 'General', version: '1.0.0', mode: 'Indexed' } },
        { id: 'c', type: 'condition', x: 360, y: 60, data: { source: 'field', field: "tags['Protected']", operator: 'equals', valueType: 'string', value: 'true' } },
        { id: 'e', type: 'effect', x: 360, y: 250, data: { effect: 'DenyAction', cascadeRg: 'deny' } }
      ],
      edges: [{ from: 'c', to: 'p', toPort: 'if' }, { from: 'e', to: 'p', toPort: 'then' }]
    }
  }
];
