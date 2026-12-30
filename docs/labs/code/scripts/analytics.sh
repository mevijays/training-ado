#!/usr/bin/env bash
# Delivery metrics from Azure DevOps Analytics (read only).
# Usage: ./analytics.sh <organization> <project> [days]
# Needs: curl, jq, and one of:
#   - az login with an account in the tenant of the organization, or
#   - AZURE_DEVOPS_EXT_PAT with the scope "Analytics (Read)".
#     Use this for an organization that is not connected to Entra ID.
set -euo pipefail

org=${1:?organization is required}
project=${2:?project is required}
days=${3:-90}
since=$(date -u -v-"${days}"d +%Y-%m-%dZ 2>/dev/null || date -u -d "-${days} days" +%Y-%m-%dZ)
base="https://analytics.dev.azure.com/${org}/${project}/_odata/v4.0-preview"
if [[ -n "${AZURE_DEVOPS_EXT_PAT:-}" ]]; then
  auth="Basic $(printf ':%s' "$AZURE_DEVOPS_EXT_PAT" | base64 | tr -d '\n')"
else
  # 499b84ac-... is the fixed application ID of Azure DevOps.
  auth="Bearer $(az account get-access-token --resource 499b84ac-1321-427f-aa17-267ca6975798 --query accessToken -o tsv)"
fi

# The header is read from stdin, so the token is not visible in the process list.
query() {
  local answer
  answer=$(curl -sS --fail-with-body -G "$base/$1" -H @- --data-urlencode "$2" <<<"Authorization: $auth") || answer=""
  # A token that is not accepted gives 401 or a sign-in page in HTML, not JSON.
  if ! jq -e . >/dev/null 2>&1 <<<"$answer"; then
    echo "No data from '$org'. Check the names, or set AZURE_DEVOPS_EXT_PAT (scope: Analytics, Read)." >&2
    return 1
  fi
  printf '%s\n' "$answer"
}

echo "== Pipeline runs since $since"
query PipelineRuns "\$apply=filter(CompletedDate ge $since)/groupby((Pipeline/PipelineName),aggregate(\$count as Runs,SucceededCount with sum as Passed,FailedCount with sum as Failed,TotalDurationSeconds with average as AvgSeconds))" |
  jq -r '.value[] | [.Pipeline.PipelineName, .Runs, .Passed, .Failed, (.AvgSeconds // 0 | floor)] | @tsv' |
  { printf 'PIPELINE\tRUNS\tPASSED\tFAILED\tAVG_SECONDS\n'; cat; } | column -t -s $'\t'

echo "== Completed work items since $since"
query WorkItems "\$apply=filter(StateCategory eq 'Completed' and CompletedDate ge $since)/groupby((WorkItemType),aggregate(\$count as Items,LeadTimeDays with average as LeadDays,CycleTimeDays with average as CycleDays))" |
  jq -r '.value[] | "\(.WorkItemType): \(.Items) items, lead \(.LeadDays // 0 | . * 10 | round / 10) days, cycle \(.CycleDays // 0 | . * 10 | round / 10) days"'
