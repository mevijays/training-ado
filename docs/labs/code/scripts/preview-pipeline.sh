#!/usr/bin/env bash
# Compile a local YAML file with Azure Pipelines. Nothing is run.
# Usage:  ADO_ORG=<org> ADO_PROJECT=<project> ./preview-pipeline.sh <pipeline-id> <file.yml>
# Needs:  jq, Azure CLI with the azure-devops extension, and a sign-in that can read the project.
# <pipeline-id> can be any YAML pipeline in the project. Its own YAML is not changed.
set -euo pipefail

pipeline_id=${1:?pipeline id is required}
file=${2:?yaml file is required}
: "${ADO_ORG:?set ADO_ORG}" "${ADO_PROJECT:?set ADO_PROJECT}"
body=$(mktemp)
trap 'rm -f "$body"' EXIT

jq -n --rawfile yaml "$file" '{previewRun: true, yamlOverride: $yaml}' > "$body"
az devops invoke --org "https://dev.azure.com/$ADO_ORG" \
  --area pipelines --resource runs \
  --route-parameters project="$ADO_PROJECT" pipelineId="$pipeline_id" \
  --http-method POST --in-file "$body" --api-version 7.1 \
  --query finalYaml --output tsv
