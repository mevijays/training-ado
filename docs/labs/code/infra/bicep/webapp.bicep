// Linux web app with a staging slot, monitoring, and no stored credentials.
targetScope = 'resourceGroup'

@description('Short name used in resource names. Lower case letters and numbers.')
@minLength(3)
@maxLength(12)
param prefix string

@allowed(['dev', 'prod'])
param environmentName string

param location string = resourceGroup().location

@description('Slots need S1 or higher. B1 is cheaper but has no slots.')
param skuName string = environmentName == 'prod' ? 'S1' : 'B1'

var suffix = uniqueString(resourceGroup().id)
var appName = 'app-${prefix}-${environmentName}-${suffix}'
var hasSlot = startsWith(skuName, 'S') || startsWith(skuName, 'P')
var tags = { workload: prefix, environment: environmentName, managedBy: 'bicep' }

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-${prefix}-${environmentName}-${suffix}'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-${prefix}-${environmentName}-${suffix}'
  location: location
  kind: 'web'
  tags: tags
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: logs.id
  }
}

resource plan 'Microsoft.Web/serverfarms@2024-04-01' = {
  name: 'plan-${prefix}-${environmentName}-${suffix}'
  location: location
  kind: 'linux'
  tags: tags
  sku: { name: skuName }
  properties: { reserved: true }
}

var siteConfig = {
  linuxFxVersion: 'NODE|24-lts'
  minTlsVersion: '1.2'
  ftpsState: 'Disabled'
  healthCheckPath: '/healthz'
  appCommandLine: 'node src/server.js'
}

resource app 'Microsoft.Web/sites@2024-04-01' = {
  name: appName
  location: location
  kind: 'app,linux'
  tags: tags
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: siteConfig
  }

  resource settings 'config' = {
    name: 'appsettings'
    properties: {
      APPLICATIONINSIGHTS_CONNECTION_STRING: insights.properties.ConnectionString
      SLOT_NAME: 'production'
      SCM_DO_BUILD_DURING_DEPLOYMENT: 'false'
    }
  }

  // SLOT_NAME stays with its slot during a swap.
  resource sticky 'config' = if (hasSlot) {
    name: 'slotConfigNames'
    properties: { appSettingNames: ['SLOT_NAME'] }
  }

  resource staging 'slots' = if (hasSlot) {
    name: 'staging'
    location: location
    kind: 'app,linux'
    tags: tags
    identity: { type: 'SystemAssigned' }
    properties: {
      serverFarmId: plan.id
      httpsOnly: true
      siteConfig: siteConfig
    }

    resource slotSettings 'config' = {
      name: 'appsettings'
      properties: {
        APPLICATIONINSIGHTS_CONNECTION_STRING: insights.properties.ConnectionString
        SLOT_NAME: 'staging'
        SCM_DO_BUILD_DURING_DEPLOYMENT: 'false'
      }
    }
  }
}

output appName string = app.name
output appUrl string = 'https://${app.properties.defaultHostName}'
output workspaceId string = logs.id
output appInsightsName string = insights.name
