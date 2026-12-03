/* Stammdaten: Ressourcentypen, Aliase, Operatoren, Effekte, Built-ins.
   Aliase sind Vorschläge – jederzeit frei überschreibbar.
   Abgleich mit Built-in-Definitionen (github.com/Azure/azure-policy) und Microsoft Learn: Stand 2026-12-02, Details in docs/datenabgleich.md.
   Prüfen: Get-AzPolicyAlias -NamespaceMatch 'Microsoft.Storage'  bzw.
           az provider show --namespace Microsoft.Storage --expand "resourceTypes/aliases" */
window.PB_DATA = {
  resourceTypes: [
    { type: 'Microsoft.Storage/storageAccounts', label: 'Speicherkonto', aliases: [
      'supportsHttpsTrafficOnly', 'minimumTlsVersion', 'allowBlobPublicAccess', 'allowSharedKeyAccess',
      'publicNetworkAccess', 'networkAcls.defaultAction', 'networkAcls.bypass', 'allowCrossTenantReplication',
      'encryption.requireInfrastructureEncryption', 'encryption.keySource', 'sasPolicy', 'sku.name'] },
    { type: 'Microsoft.Storage/storageAccounts/blobServices', label: 'Blob-Dienst', aliases: [
      'isVersioningEnabled', 'deleteRetentionPolicy.enabled', 'containerDeleteRetentionPolicy.enabled'] },
    { type: 'Microsoft.Compute/virtualMachines', label: 'Virtuelle Maschine', aliases: [
      'sku.name', 'imagePublisher', 'imageOffer', 'imageSku', 'licenseType',
      'securityProfile.encryptionAtHost', 'securityProfile.securityType', 'storageProfile.osDisk.osType'], absolute: {
      imagePublisher: 'Microsoft.Compute/imagePublisher', imageOffer: 'Microsoft.Compute/imageOffer',
      imageSku: 'Microsoft.Compute/imageSku', licenseType: 'Microsoft.Compute/licenseType' } },
    { type: 'Microsoft.Compute/virtualMachineScaleSets', label: 'VM Scale Set', aliases: [
      'virtualMachineProfile.securityProfile.encryptionAtHost', 'virtualMachineProfile.securityProfile.securityType',
      'upgradePolicy.automaticOSUpgradePolicy.enableAutomaticOSUpgrade', 'upgradePolicy.automaticOSUpgrade'] },
    { type: 'Microsoft.Compute/disks', label: 'Managed Disk', aliases: [
      'sku.name', 'networkAccessPolicy', 'publicNetworkAccess', 'encryption.diskEncryptionSetId'] },
    { type: 'Microsoft.Network/publicIPAddresses', label: 'Öffentliche IP', aliases: ['sku.tier', 'publicIPAllocationMethod'] },
    { type: 'Microsoft.Network/networkInterfaces', label: 'Netzwerkkarte', aliases: ['enableIpForwarding'] },
    { type: 'Microsoft.Network/networkSecurityGroups/securityRules', label: 'NSG-Regel', aliases: [
      'access', 'direction', 'destinationPortRange', 'sourceAddressPrefix'] },
    { type: 'Microsoft.Network/virtualNetworks', label: 'Virtuelles Netzwerk', aliases: ['enableDdosProtection', 'ddosProtectionPlan.id'] },
    { type: 'Microsoft.Network/applicationGateways', label: 'Application Gateway', aliases: [
      'firewallPolicy.id', 'sslPolicy.minProtocolVersion', 'sslPolicy.policyName', 'sku.tier'] },
    { type: 'Microsoft.Network/applicationGatewayWebApplicationFirewallPolicies', label: 'WAF-Richtlinie (App Gateway)', aliases: [
      'policySettings.mode', 'policySettings.requestBodyCheck'] },
    { type: 'Microsoft.Network/azureFirewalls', label: 'Azure Firewall', aliases: ['sku.tier', 'threatIntelMode', 'firewallPolicy.id', 'zones'] },
    { type: 'Microsoft.KeyVault/vaults', label: 'Key Vault', aliases: [
      'enableSoftDelete', 'enablePurgeProtection', 'enableRbacAuthorization', 'publicNetworkAccess', 'networkAcls.defaultAction'] },
    { type: 'Microsoft.Sql/servers', label: 'SQL Server', aliases: ['minimalTlsVersion', 'publicNetworkAccess', 'administrators.azureADOnlyAuthentication'] },
    { type: 'Microsoft.Sql/managedInstances', label: 'SQL Managed Instance', aliases: [
      'minimalTlsVersion', 'publicDataEndpointEnabled', 'administrators.azureADOnlyAuthentication', 'requestedBackupStorageRedundancy'] },
    { type: 'Microsoft.DBforPostgreSQL/flexibleServers', label: 'PostgreSQL Flexible Server', aliases: [
      'network.publicNetworkAccess', 'authConfig.activeDirectoryAuth', 'authConfig.passwordAuth', 'backup.geoRedundantBackup',
      'highAvailability.mode', 'dataEncryption.type'] },
    { type: 'Microsoft.DBforMySQL/flexibleServers', label: 'MySQL Flexible Server', aliases: ['network.publicNetworkAccess', 'highAvailability.mode'] },
    { type: 'Microsoft.DocumentDB/databaseAccounts', label: 'Cosmos DB', aliases: [
      'publicNetworkAccess', 'disableLocalAuth', 'disableKeyBasedMetadataWriteAccess', 'keyVaultKeyUri', 'isVirtualNetworkFilterEnabled'] },
    { type: 'Microsoft.Cache/redis', label: 'Azure Cache for Redis', aliases: [
      'enableNonSslPort', 'minimumTlsVersion', 'publicNetworkAccess', 'disableAccessKeyAuthentication', 'sku.name'] },
    { type: 'Microsoft.EventHub/namespaces', label: 'Event Hubs Namespace', aliases: [
      'publicNetworkAccess', 'disableLocalAuth', 'minimumTlsVersion', 'sku.name'] },
    { type: 'Microsoft.ServiceBus/namespaces', label: 'Service Bus Namespace', aliases: [
      'publicNetworkAccess', 'disableLocalAuth', 'minimumTlsVersion', 'sku.tier'] },
    { type: 'Microsoft.Web/sites', label: 'App Service / Function', aliases: [
      'httpsOnly', 'publicNetworkAccess', 'clientCertEnabled', 'virtualNetworkSubnetId'] },
    { type: 'Microsoft.Web/sites/config', label: 'App-Service-Konfiguration', aliases: [
      'ftpsState', 'minTlsVersion', 'web.remoteDebuggingEnabled'] },
    { type: 'Microsoft.ApiManagement/service', label: 'API Management', aliases: ['sku.name', 'virtualNetworkType', 'platformVersion'] },
    { type: 'Microsoft.ContainerRegistry/registries', label: 'Container Registry', aliases: [
      'adminUserEnabled', 'anonymousPullEnabled', 'publicNetworkAccess', 'sku.name'] },
    { type: 'Microsoft.ContainerService/managedClusters', label: 'AKS-Cluster', aliases: [
      'enableRBAC', 'disableLocalAccounts', 'apiServerAccessProfile.enablePrivateCluster', 'apiServerAccessProfile.authorizedIPRanges',
      'aadProfile', 'addonProfiles.azurePolicy.enabled', 'securityProfile.workloadIdentity.enabled',
      'securityProfile.defender.securityMonitoring.enabled', 'autoUpgradeProfile.upgradeChannel'] },
    { type: 'Microsoft.App/containerApps', label: 'Container App', aliases: ['configuration.ingress.external', 'configuration.ingress.allowInsecure'] },
    { type: 'Microsoft.App/managedEnvironments', label: 'Container-Apps-Umgebung', aliases: [
      'vnetConfiguration.internal', 'vnetConfiguration.infrastructureSubnetId', 'zoneRedundant'] },
    { type: 'Microsoft.CognitiveServices/accounts', label: 'Azure AI Services / OpenAI', aliases: [
      'publicNetworkAccess', 'disableLocalAuth', 'networkAcls.defaultAction', 'restrictOutboundNetworkAccess', 'encryption.keySource'] },
    { type: 'Microsoft.Search/searchServices', label: 'Azure AI Search', aliases: [
      'publicNetworkAccess', 'disableLocalAuth', 'sku.name', 'encryptionWithCmk.enforcement'] },
    { type: 'Microsoft.DataFactory/factories', label: 'Data Factory', aliases: [
      'publicNetworkAccess', 'repoConfiguration.repositoryName', 'encryption.vaultBaseUrl'] },
    { type: 'Microsoft.Synapse/workspaces', label: 'Synapse Workspace', aliases: [
      'publicNetworkAccess', 'managedVirtualNetwork', 'managedVirtualNetworkSettings.preventDataExfiltration', 'azureADOnlyAuthentication'] },
    { type: 'Microsoft.Databricks/workspaces', label: 'Databricks Workspace', aliases: [
      'publicNetworkAccess', 'parameters.enableNoPublicIp.value', 'sku.name'] },
    { type: 'Microsoft.OperationalInsights/workspaces', label: 'Log Analytics Workspace', aliases: [
      'features.disableLocalAuth', 'publicNetworkAccessForIngestion', 'publicNetworkAccessForQuery', 'forceCmkForQuery'] },
    { type: 'Microsoft.RecoveryServices/vaults', label: 'Recovery Services Vault', aliases: [
      'publicNetworkAccess', 'securitySettings.immutabilitySettings.state', 'securitySettings.softDeleteSettings.softDeleteState',
      'securitySettings.multiUserAuthorization', 'redundancySettings.standardTierStorageRedundancy', 'encryption.keyVaultProperties.keyUri'] },
    { type: 'Microsoft.Resources/subscriptions/resourceGroups', label: 'Ressourcengruppe', aliases: [] }
  ],
  genericFields: ['name', 'fullName', 'type', 'kind', 'location', 'id', 'tags', "tags['Environment']", "tags['CostCenter']", 'identity.type', 'identity.userAssignedIdentities'],
  operators: [
    { op: 'equals', label: 'ist gleich' }, { op: 'notEquals', label: 'ist ungleich' },
    { op: 'in', label: 'ist in Liste', array: true }, { op: 'notIn', label: 'ist nicht in Liste', array: true },
    { op: 'like', label: 'passt auf Muster (*)' }, { op: 'notLike', label: 'passt nicht auf Muster (*)' },
    { op: 'match', label: 'match (# Ziffer, ? Buchstabe)' }, { op: 'notMatch', label: 'notMatch' },
    { op: 'matchInsensitively', label: 'match (ohne Groß/Klein)' }, { op: 'notMatchInsensitively', label: 'notMatch (ohne Groß/Klein)' },
    { op: 'contains', label: 'enthält' }, { op: 'notContains', label: 'enthält nicht' },
    { op: 'containsKey', label: 'enthält Schlüssel' }, { op: 'notContainsKey', label: 'enthält Schlüssel nicht' },
    { op: 'less', label: '<' }, { op: 'lessOrEquals', label: '≤' }, { op: 'greater', label: '>' }, { op: 'greaterOrEquals', label: '≥' },
    { op: 'exists', label: 'existiert (true/false)', bool: true }
  ],
  effects: {
    Deny: { color: '#d13438', desc: 'Blockiert nicht konforme Erstellungen/Änderungen.' },
    Audit: { color: '#ca5010', desc: 'Protokolliert nicht konforme Ressourcen.' },
    Disabled: { color: '#8a8886', desc: 'Policy wird nicht ausgewertet.' },
    Modify: { color: '#0078d4', desc: 'Ändert Eigenschaften/Tags (Managed Identity nötig).' },
    Append: { color: '#038387', desc: 'Fügt Felder bei Erstellung/Update hinzu.' },
    AuditIfNotExists: { color: '#8764b8', desc: 'Auditiert, wenn eine zugehörige Ressource fehlt.' },
    DeployIfNotExists: { color: '#107c10', desc: 'Deployt eine fehlende zugehörige Ressource (Managed Identity nötig).' },
    DenyAction: { color: '#a4262c', desc: 'Blockiert Aktionen (z. B. Löschen).' },
    Manual: { color: '#605e5c', desc: 'Manuelle Attestierung.' }
  },
  /* Reihenfolge der ersten vier Einträge nicht ändern: app.js/wizard.js greifen per Index darauf zu. */
  roles: [
    { id: '/providers/Microsoft.Authorization/roleDefinitions/b24988ac-6180-42a0-ab88-20f7382dd24c', label: 'Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/4a9ae827-6dc8-4573-8ac7-8239d42aa03f', label: 'Tag Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/749f88d5-cbae-40b8-bcfc-e573ddc772fa', label: 'Monitoring Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/92aaf0da-9dab-42b6-94a3-d43ce8d16293', label: 'Log Analytics Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/17d1049b-9a84-46fb-8f53-869881c3d3ab', label: 'Storage Account Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/f25e0fa2-a7c8-4377-a976-54943a77a395', label: 'Key Vault Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/4d97b98b-1d4f-4787-a291-c67834d212e7', label: 'Network Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/b12aa53e-6015-4669-85d0-8515ebb3ae7f', label: 'Private DNS Zone Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/9980e02c-c2be-4d73-94e8-173b1dc7cf3c', label: 'Virtual Machine Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/6d8ee4ec-f05a-4a1d-8b00-a9b17e38b437', label: 'SQL Server Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/9b7fa17d-e63e-47b0-bb0a-15c516ac86ec', label: 'SQL DB Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/de139f84-1756-47ae-9be6-808fbbe84772', label: 'Website Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/ed7f3fbd-7b88-4dd4-9017-9adb7ce333f8', label: 'Azure Kubernetes Service Contributor Role' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/5e467623-bb1f-42f4-a55d-6e525e11384b', label: 'Backup Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/25fbc0a9-bd7c-42a3-aa1a-3b75d497ee68', label: 'Cognitive Services Contributor' },
    { id: '/providers/Microsoft.Authorization/roleDefinitions/7ca78c08-252a-4471-8644-bb5ff32d4ba0', label: 'Search Service Contributor' }
  ],
  builtins: [
    { id: '/providers/Microsoft.Authorization/policyDefinitions/e56962a6-4747-49cd-b67b-bf8b01975c4c', name: 'Allowed locations', params: { listOfAllowedLocations: { value: ['westeurope', 'germanywestcentral'] } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/e765b5de-1225-4ba3-bd56-1ac6695af988', name: 'Allowed locations for resource groups', params: { listOfAllowedLocations: { value: ['westeurope', 'germanywestcentral'] } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/0a914e76-4921-4c19-b460-a2d36003525a', name: 'Audit resource location matches resource group location', params: { effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/a08ec900-254a-4555-9bf5-e42af04b5c5c', name: 'Allowed resource types', params: { listOfResourceTypesAllowed: { value: [] } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/6c112d4e-5bc7-47ae-a041-ea2d9dccd749', name: 'Not allowed resource types', params: { listOfResourceTypesNotAllowed: { value: [] } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/78460a36-508a-49a4-b2b2-2f5ec564f4bb', name: 'Do not allow deletion of resource types', params: { listOfResourceTypesDisallowedForDeletion: { value: [] } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/871b6d14-10aa-478d-b590-94f262ecfa99', name: 'Require a tag on resources', params: { tagName: { value: 'CostCenter' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/1e30110a-5ceb-460c-a204-c1c3969c6d62', name: 'Require a tag and its value on resources', params: { tagName: { value: 'Environment' }, tagValue: { value: 'Production' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/96670d01-0a4d-4649-9c89-2d3abc0a5025', name: 'Require a tag on resource groups', params: { tagName: { value: 'CostCenter' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/4f9dc7db-30c1-420c-b61a-e1d640128d26', name: 'Add a tag to resources', params: { tagName: { value: 'Environment' }, tagValue: { value: 'Production' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/5ffd78d9-436d-4b41-a421-5baa819e3008', name: 'Add or replace a tag on resources', params: { tagName: { value: 'Environment' }, tagValue: { value: 'Production' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/cd3aa116-8754-49c9-a813-ad46512ece54', name: 'Inherit a tag from the resource group', params: { tagName: { value: 'CostCenter' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/ea3f2387-9b95-492a-a190-fcdc54f7b070', name: 'Inherit a tag from the resource group if missing', params: { tagName: { value: 'CostCenter' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/40df99da-1232-49b1-a39a-6da8d878f469', name: 'Inherit a tag from the subscription if missing', params: { tagName: { value: 'CostCenter' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/cccc23c7-8427-4f53-ad12-b6a63eb452b3', name: 'Allowed virtual machine size SKUs', params: { listOfAllowedSKUs: { value: ['Standard_D2s_v5', 'Standard_D4s_v5'] } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/7433c107-6db4-4ad1-b57a-a76dce0154a1', name: 'Storage accounts should be limited by allowed SKUs', params: { listOfAllowedSKUs: { value: ['Standard_LRS', 'Standard_ZRS'] }, effect: { value: 'Deny' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/404c3081-a854-4457-ae30-26a93ef643f9', name: 'Secure transfer to storage accounts should be enabled', params: { effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/fe83a0eb-a853-422d-aac2-1bffd182c5d0', name: 'Storage accounts should have the specified minimum TLS version', params: { minimumTlsVersion: { value: 'TLS1_2' }, effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/b2982f36-99f2-4db5-8eff-283140c09693', name: 'Storage accounts should disable public network access', params: { effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/0b60c0b2-2dc2-4e1c-b5c9-abbed971de53', name: 'Key vaults should have deletion protection enabled', params: { effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/12d4fa5e-1f9f-4c21-97a9-b99b3c6611b5', name: 'Azure Key Vault should use RBAC permission model', params: { effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/32e6bbec-16b6-44c2-be37-c5b672d103cf', name: 'Azure SQL Database should be running TLS version 1.2 or newer', params: { effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/a4af4a39-4135-47fb-b175-47fbdf85311d', name: 'App Service apps should only be accessible over HTTPS', params: { effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/993c2fcd-2b29-49d2-9eb0-df2c3a730c32', name: 'Azure Kubernetes Service Clusters should have local authentication methods disabled', params: { effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/71ef260a-8f18-47b7-abcb-62d0673d94dc', name: 'Azure AI Services resources should have key access disabled (disable local authentication)', params: { effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/fc4d8e41-e223-45ea-9bf5-eada37891d87', name: 'Virtual machines and virtual machine scale sets should have encryption at host enabled', params: { effect: { value: 'Audit' } } },
    { id: '/providers/Microsoft.Authorization/policyDefinitions/06a78e20-9358-41c9-923c-fb736d382a4d', name: 'Audit VMs that do not use managed disks', params: {} }
  ],
  categories: ['General', 'Tags', 'Storage', 'Compute', 'Network', 'Security Center', 'Key Vault', 'SQL', 'PostgreSQL', 'Cosmos DB', 'Cache',
    'Event Hub', 'Service Bus', 'App Service', 'API Management', 'Kubernetes', 'Container Registry', 'Container Apps', 'Cognitive Services',
    'Search', 'Data Factory', 'Synapse', 'Azure Databricks', 'Monitoring', 'Backup']
};

/* Wertvorschläge je Feld (Endung des Feldnamens/Alias). Reihenfolge zählt: der erste Treffer gewinnt. */
PB_DATA.regions = ['westeurope', 'germanywestcentral', 'northeurope', 'swedencentral', 'francecentral', 'switzerlandnorth', 'uksouth', 'eastus', 'eastus2', 'westus2', 'global'];
PB_DATA.valueHints = [
  { match: /^location$/i, values: PB_DATA.regions, exprs: ['[resourceGroup().location]', '[subscription().location]'],
    param: { type: 'Array', name: 'listOfAllowedLocations', displayName: 'Erlaubte Standorte', strongType: 'location', single: { type: 'String', name: 'location', displayName: 'Standort', strongType: 'location' } } },
  { match: /^type$/i, values: null /* = Ressourcentypen */, param: { type: 'Array', name: 'listOfResourceTypes', displayName: 'Ressourcentypen', strongType: 'resourceTypes' } },
  { match: /^tags(\[|\.)/i, values: ['Production', 'Test', 'Development'], exprs: ["[resourceGroup().tags['Environment']]", "[subscription().tags['Environment']]"],
    param: { type: 'String', name: 'tagValue', displayName: 'Tag-Wert' } },
  { match: /^name$/i, values: ['prod-*', '*-rg', 'st*'], exprs: ["[concat(parameters('prefix'), '*')]"], param: { type: 'String', name: 'namePattern', displayName: 'Namensmuster' } },
  { match: /minimumTlsVersion$|minimalTlsVersion$|minTlsVersion$/i, values: ['TLS1_2', 'TLS1_3', '1.2', '1.3'], param: { type: 'String', name: 'minimumTlsVersion', displayName: 'Minimale TLS-Version' } },
  { match: /minProtocolVersion$/i, values: ['TLSv1_2', 'TLSv1_3', 'TLSv1_0', 'TLSv1_1'] },
  { match: /publicNetworkAccess(ForIngestion|ForQuery)?$/i, values: ['Disabled', 'Enabled', 'SecuredByPerimeter'] },
  { match: /defaultAction$/i, values: ['Deny', 'Allow'] },
  { match: /ftpsState$/i, values: ['FtpsOnly', 'Disabled', 'AllAllowed'] },
  { match: /networkAccessPolicy$/i, values: ['DenyAll', 'AllowPrivate', 'AllowAll'] },
  { match: /securityType$/i, values: ['TrustedLaunch', 'ConfidentialVM', 'Standard'] },
  { match: /licenseType$/i, values: ['Windows_Server', 'Windows_Client', 'RHEL_BYOS', 'SLES_BYOS', 'None'] },
  { match: /highAvailability\.mode$/i, values: ['ZoneRedundant', 'SameZone', 'Disabled'] },
  { match: /threatIntelMode$/i, values: ['Alert', 'Deny', 'Off'] },
  { match: /policySettings\.mode$/i, values: ['Prevention', 'Detection'] },
  { match: /upgradeChannel$/i, values: ['rapid', 'stable', 'patch', 'node-image', 'none'] },
  { match: /virtualNetworkType$/i, values: ['None', 'External', 'Internal'] },
  { match: /softDeleteState$/i, values: ['AlwaysOn', 'Enabled', 'Disabled'] },
  { match: /immutabilitySettings\.state$/i, values: ['Locked', 'Unlocked', 'Disabled'] },
  { match: /multiUserAuthorization$/i, values: ['Enabled', 'Disabled'] },
  { match: /StorageRedundancy$/i, values: ['GeoRedundant', 'ZoneRedundant', 'LocallyRedundant', 'Local', 'Zone', 'Geo'] },
  { match: /authConfig\.(activeDirectoryAuth|passwordAuth)$|geoRedundantBackup$|encryptionWithCmk\.enforcement$/i, values: ['Enabled', 'Disabled'] },
  { match: /keySource$/i, values: ['Microsoft.Keyvault', 'Microsoft.Storage', 'Microsoft.CognitiveServices'] },
  { match: /sku\.tier$/i, values: ['Standard', 'Premium', 'Basic', 'Regional', 'Global', 'WAF_v2', 'Standard_v2'] },
  { match: /sku\.name$/i, values: ['Standard_LRS', 'Standard_GRS', 'Standard_ZRS', 'Premium_LRS', 'Basic', 'Standard', 'Premium'],
    param: { type: 'Array', name: 'listOfAllowedSKUs', displayName: 'Erlaubte SKUs' } },
  { match: /^kind$/i, values: ['StorageV2', 'BlobStorage', 'app', 'functionapp', 'app,linux'] },
  { match: /identity\.type$/i, values: ['SystemAssigned', 'UserAssigned', 'SystemAssigned, UserAssigned', 'None'] },
  { match: /securityRules\/access$/i, values: ['Allow', 'Deny'] },
  { match: /direction$/i, values: ['Inbound', 'Outbound'] },
  { match: /sourceAddressPrefix$/i, values: ['*', 'Internet', '0.0.0.0/0', 'VirtualNetwork'] },
  { match: /destinationPortRange$/i, values: ['22', '3389', '*'] },
  { match: /(enable|disable|supports|allow|httpsOnly|adminUserEnabled|enablePrivateCluster)[A-Za-z]*$/i, values: ['true', 'false'], bool: true },
  { match: /(Enabled|encryptionAtHost|requireInfrastructureEncryption|ingress\.external|preventDataExfiltration|forceCmkForQuery|enableRBAC|zoneRedundant|restrictOutboundNetworkAccess|azureADOnlyAuthentication|requestBodyCheck)$/i, values: ['true', 'false'], bool: true }
];
PB_DATA.expressions = [
  "[resourceGroup().location]", "[resourceGroup().name]", "[resourceGroup().tags['Environment']]",
  "[subscription().subscriptionId]", "[subscription().displayName]",
  "[field('location')]", "[field('name')]", "[field('type')]",
  "[toLower(field('name'))]", "[length(field('name'))]", "[utcNow()]"
];
PB_DATA.fieldExpressions = [
  "[concat('tags[', parameters('tagName'), ']')]",
  "[resourceGroup().location]", "[resourceGroup().tags[parameters('tagName')]]",
  "[length(field('Microsoft.Network/networkSecurityGroups/securityRules[*]'))]"
];

/* Wissensbasis: typische Prüfungen je Ressourcentyp.
   Die Bedingungen beschreiben immer den NICHT konformen Zustand (der Effekt greift, wenn sie zutreffen).
   Mehrere Bedingungen einer Prüfung werden mit UND (allOf) verknüpft.
   Hinweis: notEquals/notIn/notLike treffen auch, wenn die Eigenschaft fehlt; equals/in nicht.
   field ohne "/" wird an den Ressourcentyp angehängt (Alias), abs:true = Feld unverändert. */
const PB_CK = (label, conds, extra) => Object.assign({ label, conds }, extra || {});
const PB_C = (field, operator, value, valueType, more) => Object.assign({ field, operator, value, valueType: valueType || 'string' }, more || {});
PB_DATA.checks = {
  'Microsoft.Storage/storageAccounts': [
    PB_CK('HTTPS erzwingen', [PB_C('supportsHttpsTrafficOnly', 'equals', 'false', 'boolean')]),
    PB_CK('Mindestens TLS 1.2', [PB_C('minimumTlsVersion', 'notEquals', 'TLS1_2')]),
    PB_CK('Kein öffentlicher Blob-Zugriff', [PB_C('allowBlobPublicAccess', 'notEquals', 'false', 'boolean')]),
    PB_CK('Shared-Key-Zugriff deaktivieren', [PB_C('allowSharedKeyAccess', 'notEquals', 'false', 'boolean')]),
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notIn', 'Disabled, SecuredByPerimeter', 'array')]),
    PB_CK('Firewall: standardmäßig blockieren', [PB_C('networkAcls.defaultAction', 'notEquals', 'Deny')]),
    PB_CK('Vertrauenswürdige Microsoft-Dienste zulassen', [
      PB_C('networkAcls.bypass', 'exists', 'true', 'boolean'), PB_C('networkAcls.bypass', 'notContains', 'AzureServices')]),
    PB_CK('Keine mandantenübergreifende Replikation', [PB_C('allowCrossTenantReplication', 'notEquals', 'false', 'boolean')]),
    PB_CK('Infrastrukturverschlüsselung aktiv', [PB_C('encryption.requireInfrastructureEncryption', 'notEquals', 'true', 'boolean')]),
    PB_CK('Kundenseitig verwalteter Schlüssel (CMK)', [PB_C('encryption.keySource', 'notEquals', 'Microsoft.Keyvault')]),
    PB_CK('SAS-Ablaufrichtlinie vorhanden', [PB_C('sasPolicy', 'exists', 'false', 'boolean')]),
    PB_CK('Nur erlaubte SKUs', [PB_C('sku.name', 'notIn', 'Standard_LRS, Standard_ZRS', 'array', { param: { name: 'listOfAllowedSKUs', displayName: 'Erlaubte SKUs' } })])
  ],
  'Microsoft.Storage/storageAccounts/blobServices': [
    PB_CK('Blob-Versionierung aktiv', [PB_C('isVersioningEnabled', 'notEquals', 'true', 'boolean')]),
    PB_CK('Soft Delete für Blobs aktiv', [PB_C('deleteRetentionPolicy.enabled', 'notEquals', 'true', 'boolean')]),
    PB_CK('Soft Delete für Container aktiv', [PB_C('containerDeleteRetentionPolicy.enabled', 'notEquals', 'true', 'boolean')])
  ],
  'Microsoft.KeyVault/vaults': [
    PB_CK('Löschschutz (Purge Protection)', [PB_C('enablePurgeProtection', 'notEquals', 'true', 'boolean')]),
    PB_CK('Soft Delete aktiv', [PB_C('enableSoftDelete', 'notEquals', 'true', 'boolean')]),
    PB_CK('RBAC statt Access Policies', [PB_C('enableRbacAuthorization', 'notEquals', 'true', 'boolean')]),
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Firewall: standardmäßig blockieren', [PB_C('networkAcls.defaultAction', 'notEquals', 'Deny')])
  ],
  'Microsoft.Sql/servers': [
    PB_CK('Mindestens TLS 1.2', [PB_C('minimalTlsVersion', 'notIn', '1.2, 1.3', 'array')]),
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Nur Entra-ID-Authentifizierung (bei Erstellung)', [PB_C('administrators.azureADOnlyAuthentication', 'notEquals', 'true', 'boolean')])
  ],
  'Microsoft.Sql/managedInstances': [
    PB_CK('Mindestens TLS 1.2', [PB_C('minimalTlsVersion', 'notIn', '1.2, 1.3', 'array')]),
    PB_CK('Kein öffentlicher Datenendpunkt', [PB_C('publicDataEndpointEnabled', 'equals', 'true', 'boolean')]),
    PB_CK('Nur Entra-ID-Authentifizierung (bei Erstellung)', [PB_C('administrators.azureADOnlyAuthentication', 'notEquals', 'true', 'boolean')]),
    PB_CK('Kein GRS-Backup (Datenresidenz)', [PB_C('requestedBackupStorageRedundancy', 'notIn', 'Local, Zone', 'array')])
  ],
  'Microsoft.DBforPostgreSQL/flexibleServers': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('network.publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Entra-ID-Authentifizierung aktiv', [PB_C('authConfig.activeDirectoryAuth', 'notEquals', 'Enabled')]),
    PB_CK('Passwort-Authentifizierung deaktivieren', [PB_C('authConfig.passwordAuth', 'notEquals', 'Disabled')]),
    PB_CK('Georedundantes Backup aktiv', [PB_C('backup.geoRedundantBackup', 'notEquals', 'Enabled')]),
    PB_CK('Hochverfügbarkeit aktiv', [PB_C('highAvailability.mode', 'notIn', 'ZoneRedundant, SameZone', 'array')]),
    PB_CK('Kundenseitig verwalteter Schlüssel (CMK)', [PB_C('dataEncryption.type', 'notEquals', 'AzureKeyVault')])
  ],
  'Microsoft.DBforMySQL/flexibleServers': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('network.publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Hochverfügbarkeit aktiv', [PB_C('highAvailability.mode', 'notIn', 'ZoneRedundant, SameZone', 'array')])
  ],
  'Microsoft.DocumentDB/databaseAccounts': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Lokale Authentifizierung (Keys) aus', [PB_C('disableLocalAuth', 'notEquals', 'true', 'boolean')]),
    PB_CK('Key-basierte Metadaten-Schreibzugriffe aus', [PB_C('disableKeyBasedMetadataWriteAccess', 'notEquals', 'true', 'boolean')]),
    PB_CK('Kundenseitig verwalteter Schlüssel (CMK)', [PB_C('keyVaultKeyUri', 'exists', 'false', 'boolean')])
  ],
  'Microsoft.Cache/redis': [
    PB_CK('Nur TLS-Port (kein Non-SSL-Port)', [PB_C('enableNonSslPort', 'equals', 'true', 'boolean')]),
    PB_CK('Mindestens TLS 1.2', [PB_C('minimumTlsVersion', 'exists', 'true', 'boolean'), PB_C('minimumTlsVersion', 'less', '1.2')]),
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Zugriffsschlüssel deaktivieren (nur Entra ID)', [PB_C('disableAccessKeyAuthentication', 'notEquals', 'true', 'boolean')])
  ],
  'Microsoft.EventHub/namespaces': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Lokale Authentifizierung (SAS) aus', [PB_C('disableLocalAuth', 'notEquals', 'true', 'boolean')]),
    PB_CK('Mindestens TLS 1.2', [PB_C('minimumTlsVersion', 'notIn', '1.2, 1.3', 'array')])
  ],
  'Microsoft.ServiceBus/namespaces': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Lokale Authentifizierung (SAS) aus', [PB_C('disableLocalAuth', 'notEquals', 'true', 'boolean')]),
    PB_CK('Mindestens TLS 1.2', [PB_C('minimumTlsVersion', 'notIn', '1.2, 1.3', 'array')])
  ],
  'Microsoft.Web/sites': [
    PB_CK('Nur HTTPS', [PB_C('httpsOnly', 'notEquals', 'true', 'boolean')]),
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Clientzertifikate erforderlich', [PB_C('clientCertEnabled', 'notEquals', 'true', 'boolean')]),
    PB_CK('VNet-Integration aktiv', [PB_C('virtualNetworkSubnetId', 'exists', 'false', 'boolean')])
  ],
  'Microsoft.Web/sites/config': [
    PB_CK('Nur FTPS oder FTP aus', [PB_C('ftpsState', 'notIn', 'FtpsOnly, Disabled', 'array')]),
    PB_CK('Mindestens TLS 1.2', [PB_C('minTlsVersion', 'notIn', '1.2, 1.3', 'array')]),
    PB_CK('Remote-Debugging aus', [PB_C('web.remoteDebuggingEnabled', 'equals', 'true', 'boolean')])
  ],
  'Microsoft.ApiManagement/service': [
    PB_CK('Nur erlaubte SKUs', [PB_C('sku.name', 'notIn', 'Developer, Premium, Isolated', 'array', { param: { name: 'listOfAllowedSKUs', displayName: 'Erlaubte SKUs' } })]),
    PB_CK('In VNet bereitgestellt', [PB_C('virtualNetworkType', 'notIn', 'External, Internal', 'array')]),
    PB_CK('Plattformversion stv2', [PB_C('platformVersion', 'equals', 'stv1')])
  ],
  'Microsoft.ContainerRegistry/registries': [
    PB_CK('Admin-Benutzer deaktivieren', [PB_C('adminUserEnabled', 'equals', 'true', 'boolean')]),
    PB_CK('Anonymen Pull deaktivieren', [PB_C('anonymousPullEnabled', 'equals', 'true', 'boolean')]),
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Nur erlaubte SKUs', [PB_C('sku.name', 'notIn', 'Premium', 'array', { param: { name: 'listOfAllowedSKUs', displayName: 'Erlaubte SKUs' } })])
  ],
  'Microsoft.ContainerService/managedClusters': [
    PB_CK('Kubernetes-RBAC aktiv', [PB_C('enableRBAC', 'equals', 'false', 'boolean')]),
    PB_CK('Lokale Konten deaktivieren', [PB_C('disableLocalAccounts', 'notEquals', 'true', 'boolean')]),
    PB_CK('Entra-ID-Integration aktiv', [PB_C('aadProfile', 'exists', 'false', 'boolean')]),
    PB_CK('Privater Cluster', [PB_C('apiServerAccessProfile.enablePrivateCluster', 'notEquals', 'true', 'boolean')]),
    PB_CK('Autorisierte IP-Bereiche (wenn nicht privat)', [
      PB_C('apiServerAccessProfile.authorizedIPRanges', 'exists', 'false', 'boolean'),
      PB_C('apiServerAccessProfile.enablePrivateCluster', 'notEquals', 'true', 'boolean')]),
    PB_CK('Azure-Policy-Add-on aktiv', [PB_C('addonProfiles.azurePolicy.enabled', 'notEquals', 'true', 'boolean')]),
    PB_CK('Workload Identity aktiv', [PB_C('securityProfile.workloadIdentity.enabled', 'notEquals', 'true', 'boolean')]),
    PB_CK('Defender-Profil aktiv', [PB_C('securityProfile.defender.securityMonitoring.enabled', 'notEquals', 'true', 'boolean')]),
    PB_CK('Cluster-Auto-Upgrade aktiv', [PB_C('autoUpgradeProfile.upgradeChannel', 'notIn', 'rapid, stable, patch', 'array')])
  ],
  'Microsoft.App/containerApps': [
    PB_CK('Kein externer Ingress', [PB_C('configuration.ingress.external', 'equals', 'true', 'boolean')]),
    PB_CK('Nur HTTPS', [PB_C('configuration.ingress.allowInsecure', 'equals', 'true', 'boolean')])
  ],
  'Microsoft.App/managedEnvironments': [
    PB_CK('Nur interner Zugriff', [PB_C('vnetConfiguration.internal', 'notEquals', 'true', 'boolean')]),
    PB_CK('VNet-Integration aktiv', [PB_C('vnetConfiguration.infrastructureSubnetId', 'exists', 'false', 'boolean')]),
    PB_CK('Zonenredundanz aktiv', [PB_C('zoneRedundant', 'notEquals', 'true', 'boolean')])
  ],
  'Microsoft.CognitiveServices/accounts': [
    PB_CK('Lokale Authentifizierung (Keys) aus', [PB_C('disableLocalAuth', 'notEquals', 'true', 'boolean')]),
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Netzwerkzugriff einschränken', [
      PB_C('publicNetworkAccess', 'notEquals', 'Disabled'), PB_C('networkAcls.defaultAction', 'notEquals', 'Deny')]),
    PB_CK('Ausgehenden Zugriff einschränken', [PB_C('restrictOutboundNetworkAccess', 'notEquals', 'true', 'boolean')])
  ],
  'Microsoft.Search/searchServices': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Lokale Authentifizierung (Keys) aus', [PB_C('disableLocalAuth', 'notEquals', 'true', 'boolean')]),
    PB_CK('Keine Free-SKU (Private Link)', [PB_C('sku.name', 'equals', 'free')]),
    PB_CK('CMK-Verschlüsselung erzwingen', [PB_C('encryptionWithCmk.enforcement', 'notEquals', 'Enabled')])
  ],
  'Microsoft.DataFactory/factories': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Git-Repository angebunden', [PB_C('repoConfiguration.repositoryName', 'exists', 'false', 'boolean')]),
    PB_CK('Kundenseitig verwalteter Schlüssel (CMK)', [PB_C('encryption.vaultBaseUrl', 'exists', 'false', 'boolean')])
  ],
  'Microsoft.Synapse/workspaces': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Verwaltetes VNet aktiv', [PB_C('managedVirtualNetwork', 'notEquals', 'default')]),
    PB_CK('Datenexfiltrationsschutz aktiv', [PB_C('managedVirtualNetworkSettings.preventDataExfiltration', 'notEquals', 'true', 'boolean')]),
    PB_CK('Nur Entra-ID-Authentifizierung (bei Erstellung)', [PB_C('azureADOnlyAuthentication', 'notEquals', 'true', 'boolean')])
  ],
  'Microsoft.Databricks/workspaces': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Keine öffentlichen IPs für Cluster', [PB_C('parameters.enableNoPublicIp.value', 'notEquals', 'true', 'boolean')]),
    PB_CK('Premium-SKU', [PB_C('sku.name', 'notEquals', 'Premium')])
  ],
  'Microsoft.OperationalInsights/workspaces': [
    PB_CK('Nur Entra-ID-Ingestion (lokale Auth aus)', [PB_C('features.disableLocalAuth', 'notEquals', 'true', 'boolean')]),
    PB_CK('Keine öffentliche Ingestion', [PB_C('publicNetworkAccessForIngestion', 'notEquals', 'Disabled')]),
    PB_CK('Keine öffentlichen Abfragen', [PB_C('publicNetworkAccessForQuery', 'notEquals', 'Disabled')]),
    PB_CK('Gespeicherte Abfragen mit CMK', [PB_C('forceCmkForQuery', 'notEquals', 'true', 'boolean')])
  ],
  'Microsoft.RecoveryServices/vaults': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Unveränderlichkeit gesperrt (Immutability)', [PB_C('securitySettings.immutabilitySettings.state', 'notEquals', 'Locked')]),
    PB_CK('Soft Delete dauerhaft aktiv (AlwaysOn)', [PB_C('securitySettings.softDeleteSettings.softDeleteState', 'notEquals', 'AlwaysOn')]),
    PB_CK('Mehrbenutzerautorisierung (MUA) aktiv', [PB_C('securitySettings.multiUserAuthorization', 'notEquals', 'Enabled')]),
    PB_CK('Kundenseitig verwalteter Schlüssel (CMK)', [PB_C('encryption.keyVaultProperties.keyUri', 'exists', 'false', 'boolean')])
  ],
  'Microsoft.Compute/virtualMachines': [
    PB_CK('Nur erlaubte VM-Größen', [PB_C('sku.name', 'notIn', 'Standard_B2s, Standard_D2s_v5, Standard_D4s_v5', 'array', { param: { name: 'listOfAllowedSKUs', displayName: 'Erlaubte VM-Größen' } })]),
    PB_CK('Nur erlaubte Image-Publisher', [PB_C('Microsoft.Compute/imagePublisher', 'notIn', 'MicrosoftWindowsServer, Canonical', 'array', { abs: true })]),
    PB_CK('Verschlüsselung auf dem Host', [PB_C('securityProfile.encryptionAtHost', 'notEquals', 'true', 'boolean')]),
    PB_CK('Trusted Launch / Confidential VM', [PB_C('securityProfile.securityType', 'notIn', 'TrustedLaunch, ConfidentialVM', 'array')]),
    PB_CK('Azure Hybrid Benefit (Windows Server)', [
      PB_C('Microsoft.Compute/imagePublisher', 'equals', 'MicrosoftWindowsServer', 'string', { abs: true }),
      PB_C('Microsoft.Compute/licenseType', 'notEquals', 'Windows_Server', 'string', { abs: true })])
  ],
  'Microsoft.Compute/virtualMachineScaleSets': [
    PB_CK('Verschlüsselung auf dem Host', [PB_C('virtualMachineProfile.securityProfile.encryptionAtHost', 'notEquals', 'true', 'boolean')]),
    PB_CK('Trusted Launch / Confidential VM', [PB_C('virtualMachineProfile.securityProfile.securityType', 'notIn', 'TrustedLaunch, ConfidentialVM', 'array')]),
    PB_CK('Automatische OS-Image-Updates', [
      PB_C('upgradePolicy.automaticOSUpgradePolicy.enableAutomaticOSUpgrade', 'notEquals', 'true', 'boolean'),
      PB_C('upgradePolicy.automaticOSUpgrade', 'notEquals', 'true', 'boolean')])
  ],
  'Microsoft.Compute/disks': [
    PB_CK('Kein öffentlicher Netzwerkzugriff', [
      PB_C('networkAccessPolicy', 'notIn', 'DenyAll, AllowPrivate', 'array'), PB_C('publicNetworkAccess', 'notEquals', 'Disabled')]),
    PB_CK('Kundenseitig verwalteter Schlüssel (Disk Encryption Set)', [PB_C('encryption.diskEncryptionSetId', 'exists', 'false', 'boolean')])
  ],
  'Microsoft.Network/publicIPAddresses': [
    PB_CK('Öffentliche IPs komplett verbieten', [])
  ],
  'Microsoft.Network/networkInterfaces': [
    PB_CK('Kein IP-Forwarding', [PB_C('enableIpForwarding', 'equals', 'true', 'boolean')])
  ],
  'Microsoft.Network/networkSecurityGroups/securityRules': [
    PB_CK('Kein RDP/SSH aus dem Internet', [
      PB_C('access', 'equals', 'Allow'), PB_C('direction', 'equals', 'Inbound'),
      PB_C('destinationPortRange', 'in', '22, 3389, *', 'array'), PB_C('sourceAddressPrefix', 'in', '*, Internet, 0.0.0.0/0', 'array')])
  ],
  'Microsoft.Network/virtualNetworks': [
    PB_CK('DDoS-Schutz aktiv', [PB_C('enableDdosProtection', 'notEquals', 'true', 'boolean')])
  ],
  'Microsoft.Network/applicationGateways': [
    PB_CK('WAF-Richtlinie zugewiesen', [PB_C('firewallPolicy.id', 'exists', 'false', 'boolean')]),
    PB_CK('Mindestens TLS 1.2', [PB_C('sslPolicy.minProtocolVersion', 'in', 'TLSv1_0, TLSv1_1', 'array')])
  ],
  'Microsoft.Network/applicationGatewayWebApplicationFirewallPolicies': [
    PB_CK('WAF im Präventionsmodus', [PB_C('policySettings.mode', 'notEquals', 'Prevention')]),
    PB_CK('Request-Body-Prüfung aktiv', [PB_C('policySettings.requestBodyCheck', 'equals', 'false', 'boolean')])
  ],
  'Microsoft.Network/azureFirewalls': [
    PB_CK('Firewall Policy statt klassischer Regeln', [PB_C('firewallPolicy.id', 'exists', 'false', 'boolean')]),
    PB_CK('Threat Intelligence aktiv (klassische Regeln)', [PB_C('threatIntelMode', 'equals', 'Off')]),
    PB_CK('Über Verfügbarkeitszonen verteilt', [PB_C('zones', 'exists', 'false', 'boolean')]),
    PB_CK('Premium-SKU', [PB_C('sku.tier', 'notEquals', 'Premium')])
  ],
  'Microsoft.Resources/subscriptions/resourceGroups': []
};
/* Prüfungen, die für jeden Typ passen */
PB_DATA.genericChecks = [
  PB_CK('Pflicht-Tag „CostCenter“', [PB_C("tags['CostCenter']", 'exists', 'false', 'boolean', { abs: true })]),
  PB_CK('Pflicht-Tag „Environment“ (prod/test/dev)', [PB_C("tags['Environment']", 'notIn', 'prod, test, dev', 'array', { abs: true, param: { name: 'allowedEnvironments', displayName: 'Erlaubte Umgebungen' } })]),
  PB_CK('Nur erlaubte Standorte', [PB_C('location', 'notIn', 'westeurope, germanywestcentral', 'array', { abs: true, param: { name: 'listOfAllowedLocations', displayName: 'Erlaubte Standorte', strongType: 'location' } })]),
  PB_CK('Standort wie Ressourcengruppe', [
    PB_C('location', 'notEquals', '[resourceGroup().location]', 'string', { abs: true }), PB_C('location', 'notEquals', 'global', 'string', { abs: true })]),
  PB_CK('Managed Identity aktiv', [PB_C('identity.type', 'notLike', '*Assigned', 'string', { abs: true })]),
  PB_CK('Namenspräfix erzwingen', [PB_C('name', 'notLike', 'prefix-*', 'string', { abs: true })])
];
PB_DATA.categoryFor = function (type) {
  const ns = String(type || '').split('/')[0].toLowerCase();
  return { 'microsoft.storage': 'Storage', 'microsoft.keyvault': 'Key Vault', 'microsoft.sql': 'SQL', 'microsoft.dbformysql': 'SQL',
    'microsoft.dbforpostgresql': 'PostgreSQL', 'microsoft.documentdb': 'Cosmos DB', 'microsoft.cache': 'Cache',
    'microsoft.eventhub': 'Event Hub', 'microsoft.servicebus': 'Service Bus', 'microsoft.web': 'App Service',
    'microsoft.apimanagement': 'API Management', 'microsoft.containerservice': 'Kubernetes', 'microsoft.containerregistry': 'Container Registry',
    'microsoft.app': 'Container Apps', 'microsoft.network': 'Network', 'microsoft.compute': 'Compute',
    'microsoft.cognitiveservices': 'Cognitive Services', 'microsoft.search': 'Search', 'microsoft.datafactory': 'Data Factory',
    'microsoft.synapse': 'Synapse', 'microsoft.databricks': 'Azure Databricks', 'microsoft.operationalinsights': 'Monitoring',
    'microsoft.insights': 'Monitoring', 'microsoft.recoveryservices': 'Backup', 'microsoft.resources': 'General' }[ns] || 'General';
};

PB_DATA.aliasFor = function (rt, a) {
  if (rt.absolute && rt.absolute[a]) return rt.absolute[a];
  return rt.type + '/' + a;
};

/* Modus: Untergeordnete Typen (z. B. sites/config, blobServices, securityRules) und Ressourcengruppen
   haben keine Tags/Location → nur im Modus „All“ ausgewertet. */
PB_DATA.modeFor = function (types) {
  // Untertypen ohne Tags/Standort (z. B. sites/config, storageAccounts/blobServices, NSG securityRules),
  // Ressourcengruppen und Subscriptions → „All“. Untertypen mit Tags (z. B. Sql/servers/databases) bleiben „Indexed“.
  return (types || []).some(t => /(\/resourceGroups|\/subscriptions|\/config|[a-z]Services|\/securityRules|\/providers\/)$|\/providers\//i.test(t) || /^Microsoft\.Resources\/subscriptions$/i.test(t)) ? 'All' : 'Indexed';
};
