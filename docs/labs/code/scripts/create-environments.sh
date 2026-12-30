#!/usr/bin/env bash
# Create Azure Pipelines environments that do not exist yet.
# Usage: ADO_ORG=<org> ADO_PROJECT=<project> ./create-environments.sh dev staging production
set -euo pipefail

: "${ADO_ORG:?set ADO_ORG}" "${ADO_PROJECT:?set ADO_PROJECT}"
[[ $# -gt 0 ]] || { echo "Give at least one environment name" >&2; exit 2; }

call() {
  az devops invoke --org "https://dev.azure.com/$ADO_ORG" --only-show-errors \
    --area environments --resource environments --route-parameters project="$ADO_PROJECT" \
    --api-version 7.1 "$@"
}

existing=$(call --query "value[].name" --output tsv)
body=$(mktemp)
trap 'rm -f "$body"' EXIT

for name in "$@"; do
  if grep -qxF -- "$name" <<<"$existing"; then
    echo "exists   $name"
  else
    jq -n --arg n "$name" '{name: $n, description: "AZ-401 labs"}' > "$body"
    call --http-method POST --in-file "$body" --query name --output tsv > /dev/null
    echo "created  $name"
  fi
done
