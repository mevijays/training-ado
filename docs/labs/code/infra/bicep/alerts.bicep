// Alerts for the web app of webapp.bicep: many server errors, and slow or failed requests in the logs.
param appName string
param workspaceName string
param location string = resourceGroup().location

@description('Receives the e-mails.')
param email string

resource app 'Microsoft.Web/sites@2024-04-01' existing = {
  name: appName
}

resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' existing = {
  name: workspaceName
}

resource team 'Microsoft.Insights/actionGroups@2023-01-01' = {
  name: 'ag-az401'
  location: 'global'
  properties: {
    enabled: true
    groupShortName: 'az401'
    emailReceivers: [{ name: 'team', emailAddress: email, useCommonAlertSchema: true }]
  }
}

resource serverErrors 'Microsoft.Insights/metricAlerts@2018-03-01' = {
  name: 'alert-http-5xx'
  location: 'global'
  properties: {
    description: 'More than 5 server errors in 5 minutes'
    severity: 1
    enabled: true
    scopes: [app.id]
    evaluationFrequency: 'PT1M'
    windowSize: 'PT5M'
    criteria: {
      'odata.type': 'Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria'
      allOf: [
        {
          name: 'Http5xx'
          criterionType: 'StaticThresholdCriterion'
          metricNamespace: 'Microsoft.Web/sites'
          metricName: 'Http5xx'
          operator: 'GreaterThan'
          threshold: 5
          timeAggregation: 'Total'
        }
      ]
    }
    actions: [{ actionGroupId: team.id }]
  }
}

resource slowRequests 'Microsoft.Insights/scheduledQueryRules@2023-12-01' = {
  name: 'alert-slow-requests'
  location: location
  properties: {
    displayName: 'P95 above one second'
    severity: 2
    enabled: true
    scopes: [workspace.id]
    evaluationFrequency: 'PT5M'
    windowSize: 'PT15M'
    criteria: {
      allOf: [
        {
          query: 'AppRequests | summarize P95 = percentile(DurationMs, 95) by bin(TimeGenerated, 5m)'
          timeAggregation: 'Maximum'
          metricMeasureColumn: 'P95'
          operator: 'GreaterThan'
          threshold: 1000
          failingPeriods: { numberOfEvaluationPeriods: 2, minFailingPeriodsToAlert: 2 }
        }
      ]
    }
    autoMitigate: true
    actions: { actionGroups: [team.id] }
  }
}
