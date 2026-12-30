// Custom table and data collection rule, so a pipeline can write its own log rows.
param workspaceName string
param location string = resourceGroup().location

@description('Object ID of the pipeline identity (service connection).')
param senderObjectId string

var columns = [
  { name: 'TimeGenerated', type: 'datetime' }
  { name: 'Pipeline', type: 'string' }
  { name: 'RunId', type: 'string' }
  { name: 'Stage', type: 'string' }
  { name: 'Result', type: 'string' }
  { name: 'Commit', type: 'string' }
]
var publisherRole = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '3913510d-42f4-4e42-8a64-420c390055eb')

resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' existing = {
  name: workspaceName
}

resource table 'Microsoft.OperationalInsights/workspaces/tables@2023-09-01' = {
  parent: workspace
  name: 'PipelineRuns_CL'
  properties: {
    plan: 'Analytics'
    schema: { name: 'PipelineRuns_CL', columns: columns }
  }
}

resource dcr 'Microsoft.Insights/dataCollectionRules@2023-03-11' = {
  name: 'dcr-pipeline-runs'
  location: location
  kind: 'Direct'
  properties: {
    streamDeclarations: { 'Custom-PipelineRuns_CL': { columns: columns } }
    destinations: { logAnalytics: [{ name: 'logs', workspaceResourceId: workspace.id }] }
    dataFlows: [
      {
        streams: ['Custom-PipelineRuns_CL']
        destinations: ['logs']
        transformKql: 'source'
        outputStream: 'Custom-PipelineRuns_CL'
      }
    ]
  }
  dependsOn: [table]
}

resource canSend 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(dcr.id, senderObjectId)
  scope: dcr
  properties: {
    roleDefinitionId: publisherRole
    principalId: senderObjectId
    principalType: 'ServicePrincipal'
  }
}

output endpoint string = dcr.properties.endpoints.logsIngestion
output immutableId string = dcr.properties.immutableId
