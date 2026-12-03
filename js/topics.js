/* Themenfelder für den Policy-Katalog.
   areas   = Service-Bereiche (eine Policy kann in mehreren stehen)
   aspects = Schutzziele quer über alle Bereiche
   presets = Anwendungsfälle („Ich will …“) = Kombination aus Bereich/Schutzziel/Filtern
   Wird im Browser UND vom Build-Skript (tools/build-catalog.js) verwendet. */
(function (root) {
  const areas = [
    { id: 'ai', label: 'KI & Machine Learning', icon: 'cpu', desc: 'Azure AI Services / OpenAI, Foundry, Machine Learning, AI Search, Bot Service',
      cats: ['Cognitive Services', 'Azure Ai Services', 'Machine Learning', 'Bot Service', 'Search', 'Health Bot', 'SRE Agent'],
      types: ['Microsoft.CognitiveServices', 'Microsoft.MachineLearningServices', 'Microsoft.Search', 'Microsoft.BotService'] },
    { id: 'identity', label: 'Identität & Zugriff', icon: 'user', desc: 'Entra ID, Managed Identity, lokale Authentifizierung, RBAC, PIM',
      cats: ['Azure Active Directory', 'Managed Identity', 'Privileged Identity Management', 'Lighthouse'],
      kw: [/local auth/i, /managed identit/i, /microsoft entra/i, /azure active directory/i, /\bAAD\b/, /\bRBAC\b/i, /shared key/i, /access keys?/i, /admin (user|account)/i] },
    { id: 'network', label: 'Netzwerk & Private Link', icon: 'network', desc: 'VNets, NSGs, Firewall, öffentlicher Zugriff, Private Endpoints',
      cats: ['Network'], types: ['Microsoft.Network'],
      kw: [/private link/i, /private endpoint/i, /public network access/i, /virtual network/i, /firewall/i, /\bIP\b/] },
    { id: 'storage', label: 'Speicher & Daten', icon: 'database', desc: 'Storage, Data Lake, Data Factory, Synapse, Databricks, Purview',
      cats: ['Storage', 'Data Lake', 'Data Factory', 'Synapse', 'Azure Databricks', 'Azure Data Explorer', 'HDInsight', 'Azure Purview', 'Data Box', 'ElasticSan', 'Stream Analytics'],
      types: ['Microsoft.Storage', 'Microsoft.DataFactory', 'Microsoft.Synapse', 'Microsoft.Databricks'] },
    { id: 'db', label: 'Datenbanken', icon: 'server', desc: 'SQL, SQL MI, Cosmos DB, PostgreSQL, MySQL, Redis',
      cats: ['SQL', 'SQL Managed Instance', 'SQL Server', 'Cosmos DB', 'PostgreSQL', 'MySQL', 'Cache', 'HorizonDB'],
      types: ['Microsoft.Sql', 'Microsoft.DocumentDB', 'Microsoft.DBforPostgreSQL', 'Microsoft.DBforMySQL', 'Microsoft.Cache'] },
    { id: 'compute', label: 'Compute & VMs', icon: 'monitor', desc: 'Virtuelle Maschinen, Scale Sets, Disks, Gastkonfiguration, Updates',
      cats: ['Compute', 'Guest Configuration', 'Azure Update Manager', 'Automanage', 'Trusted Launch', 'Desktop Virtualization', 'Batch', 'Automatic Update', 'VM Image Builder', 'ChangeTrackingAndInventory'],
      types: ['Microsoft.Compute', 'Microsoft.HybridCompute'] },
    { id: 'container', label: 'Container & Kubernetes', icon: 'box', desc: 'AKS, Arc-Kubernetes, Container Registry, Container Apps/Instances',
      cats: ['Kubernetes', 'Kubernetes service', 'Container Registry', 'Container Apps', 'Container Instance', 'Container Instances', 'Service Fabric'],
      types: ['Microsoft.ContainerService', 'Microsoft.ContainerRegistry', 'Microsoft.App', 'Microsoft.ContainerInstance', 'Microsoft.Kubernetes'] },
    { id: 'apps', label: 'Apps & Integration', icon: 'layers', desc: 'App Service, Functions, API Management, Logic Apps, Event Grid/Hub, Service Bus',
      cats: ['App Service', 'API Management', 'Logic Apps', 'Event Grid', 'Event Hub', 'Service Bus', 'SignalR', 'Web PubSub', 'App Configuration', 'App Platform', 'Communication', 'CDN', 'Durable Task', 'Fluid Relay', 'Maps', 'Media Services'],
      types: ['Microsoft.Web', 'Microsoft.ApiManagement', 'Microsoft.Logic', 'Microsoft.EventGrid', 'Microsoft.EventHub', 'Microsoft.ServiceBus'] },
    { id: 'keys', label: 'Schlüssel & Geheimnisse', icon: 'key', desc: 'Key Vault, Managed HSM, Zertifikate, Secrets',
      cats: ['Key Vault', 'Attestation'], types: ['Microsoft.KeyVault'] },
    { id: 'monitor', label: 'Logging & Monitoring', icon: 'activity', desc: 'Diagnoseeinstellungen, Log Analytics, Agents, Aktivitätsprotokoll',
      cats: ['Monitoring', 'Managed Grafana'], kw: [/diagnostic/i, /log analytics/i, /resource logs/i, /activity log/i] },
    { id: 'defender', label: 'Defender & Sicherheitsstatus', icon: 'shield', desc: 'Microsoft Defender for Cloud, Schwachstellen, Sicherheitsempfehlungen',
      cats: ['Security Center', 'Security Center - Granular Pricing'] },
    { id: 'resilience', label: 'Backup & Resilienz', icon: 'refresh', desc: 'Backup, Site Recovery, Zonenredundanz, Geo-Redundanz',
      cats: ['Backup', 'Resilience', 'Site Recovery'], kw: [/zone[- ]redundan/i, /geo[- ]redundan/i, /backup/i, /availability zone/i] },
    { id: 'governance', label: 'Governance, Tags & Kosten', icon: 'tag', desc: 'Standorte, Ressourcentypen, Tags, SKUs, Souveränität',
      cats: ['General', 'Tags', 'Sovereignty', 'VirtualEnclaves', 'Portal', 'Managed Application', 'Custom Provider'] },
    { id: 'hybrid', label: 'Hybrid & Edge', icon: 'globe', desc: 'Azure Arc, Azure Local / Stack HCI, IoT, Edge',
      cats: ['Azure Arc', 'Stack HCI', 'Azure Local', 'Internet of Things', 'Azure Stack Edge', 'Azure Edge Hardware Center', 'Mobile Network'] },
    { id: 'other', label: 'Weitere', icon: 'grid', desc: 'Alles ohne eigenen Bereich', cats: [] }
  ];

  const aspects = [
    { id: 'public', label: 'Öffentlicher Zugriff', kw: [/public network access/i, /public access/i, /publicly accessible/i, /public IP/i, /internet/i, /anonymous/i, /public endpoint/i] },
    { id: 'privatelink', label: 'Private Link', kw: [/private link/i, /private endpoint/i, /private DNS/i] },
    { id: 'localauth', label: 'Lokale Authentifizierung', kw: [/local auth/i, /shared key/i, /access keys?/i, /key based/i, /key-based/i, /admin (user|account)/i, /local accounts?/i, /SAS/] },
    { id: 'identity', label: 'Entra ID / Managed Identity', kw: [/managed identit/i, /microsoft entra/i, /azure active directory/i, /\bAAD\b/, /\bRBAC\b/i] },
    { id: 'cmk', label: 'Verschlüsselung (CMK)', kw: [/customer[- ]managed key/i, /\bCMK\b/, /double encryption/i, /infrastructure encryption/i, /encrypt/i] },
    { id: 'tls', label: 'TLS / HTTPS', kw: [/\bTLS\b/i, /\bHTTPS\b/i, /secure transfer/i, /\bSSL\b/i, /\bFTPS\b/i] },
    { id: 'logging', label: 'Logging & Diagnose', kw: [/diagnostic/i, /resource logs/i, /log analytics/i, /\blogs?\b/i, /auditing/i] },
    { id: 'defender', label: 'Defender-Pläne', kw: [/defender/i, /advanced threat protection/i, /vulnerability/i] },
    { id: 'backup', label: 'Backup & Redundanz', kw: [/backup/i, /redundan/i, /zone/i, /soft delete/i, /purge protection/i, /immutab/i] },
    { id: 'restrict', label: 'Erlaubte Werte (Standort, SKU, Typ)', kw: [/allowed/i, /not allowed/i, /SKU/i, /locations?/i, /resource types?/i] },
    { id: 'tags', label: 'Tags', kw: [/\btags?\b/i] }
  ];

  // Anwendungsfälle: area/aspect/effect-Filter, sortiert nach Relevanz
  const presets = [
    { id: 'ai-secure', label: 'KI-Dienste absichern', area: 'ai', desc: 'Alle Policies rund um Azure AI Services, OpenAI, Foundry, ML, AI Search und Bots.' },
    { id: 'no-public', label: 'Öffentlichen Zugriff schließen', aspect: 'public', effects: ['Deny', 'Audit', 'Modify'], desc: 'Dienste nur noch über private Netze erreichbar machen.' },
    { id: 'no-localauth', label: 'Nur Entra-ID-Anmeldung', aspect: 'localauth', desc: 'Schlüssel, SAS und lokale Konten abschalten.' },
    { id: 'encrypt', label: 'Verschlüsselung mit eigenem Schlüssel', aspect: 'cmk', desc: 'Customer-managed Keys und doppelte Verschlüsselung.' },
    { id: 'logging', label: 'Diagnose-Logs überall', aspect: 'logging', effects: ['DeployIfNotExists', 'AuditIfNotExists'], desc: 'Diagnoseeinstellungen prüfen oder automatisch ausrollen.' },
    { id: 'tls', label: 'Moderne Verschlüsselung (TLS/HTTPS)', aspect: 'tls', desc: 'Mindest-TLS-Version und HTTPS erzwingen.' },
    { id: 'governance', label: 'Grundregeln: Standorte, Typen, Tags', area: 'governance', desc: 'Standorte und Ressourcentypen einschränken, Tags erzwingen.' },
    { id: 'aks', label: 'Kubernetes härten', area: 'container', desc: 'Pod-Sicherheit, Images, Netzwerk und Registry.' },
    { id: 'backup', label: 'Backup & Resilienz', area: 'resilience', desc: 'Backup aktivieren, Zonenredundanz, Löschschutz.' },
    { id: 'defender', label: 'Defender for Cloud aktivieren', area: 'defender', desc: 'Defender-Pläne und Sicherheitsempfehlungen.' }
  ];

  function classify(p) {
    // p: { category, displayName, description, types: [] }
    const text = `${p.displayName} ${p.description}`.replace(/https?:\/\/\S+/g, ' '); // Links (aka.ms …) nicht mitzählen
    const a = new Set();
    areas.forEach(ar => {
      if ((ar.cats || []).includes(p.category)) a.add(ar.id);
      if ((ar.types || []).some(ns => (p.types || []).some(t => t.toLowerCase().startsWith(ns.toLowerCase() + '/')))) a.add(ar.id);
    });
    // Schlüsselwort-Bereiche nur ergänzend, wenn Kategorie zu allgemein ist
    // Identität ist bereichsübergreifend → per Schlüsselwort immer; andere Schlüsselwort-Bereiche nur ohne Treffer
    areas.forEach(ar => { if (ar.kw && (ar.id === 'identity' || !a.size) && ar.kw.some(r => r.test(text))) a.add(ar.id); });
    if (!a.size) a.add('other');
    const s = aspects.filter(as => as.kw.some(r => r.test(text))).map(as => as.id);
    return { areas: [...a], aspects: s };
  }

  root.PB_TOPICS = { areas, aspects, presets, classify };
})(typeof window !== 'undefined' ? window : globalThis);
