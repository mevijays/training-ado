#!/usr/bin/env bash
# Local KQL laboratory with the Kusto emulator. Needs Docker, curl and jq.
# Usage: ./lab.sh start | query "<KQL>" | query -f <file> | stop
set -euo pipefail
cd "$(dirname "$0")"
url=http://localhost:8089

send() { # send <query|mgmt> <text>
  jq -n --arg q "$2" '{db: "NetDefaultDB", csl: $q}' |
    curl -sS -X POST "$url/v1/rest/$1" -H 'Content-Type: application/json' --data-binary @-
}

case "${1:-}" in
  start)
    docker run -d --name kusto -e ACCEPT_EULA=Y -m 4G -p 127.0.0.1:8089:8080 \
      mcr.microsoft.com/azuredataexplorer/kustainer-linux:latest > /dev/null
    echo "Waiting for the engine..."
    for _ in $(seq 60); do
      if send query 'print 1' 2> /dev/null | jq -e .Tables > /dev/null 2>&1; then break; fi
      sleep 2
    done
    command=""
    while IFS= read -r line || [[ -n $line ]]; do
      case $line in
        ---) send mgmt "$command" | jq -r '.error."@message" // empty'; command="" ;;
        //*) ;;
        *) command+="$line"$'\n' ;;
      esac
    done < setup.kql
    send mgmt "$command" | jq -r '.error."@message" // empty'
    send query 'union withsource=Table AppRequests, AppDependencies, AppExceptions, Perf, PipelineRuns_CL | summarize Rows=count() by Table | order by Table asc' |
      jq -r '.Tables[0].Rows[] | @tsv'
    ;;
  query)
    if [[ ${2:-} == -f ]]; then text=$(cat "${3:?file}"); else text=${2:?query}; fi
    answer=$(send query "$text")
    if jq -e .Tables <<< "$answer" > /dev/null 2>&1; then
      jq -r '.Tables[0] | [.Columns[].ColumnName], .Rows[] | map(tostring) | @tsv' <<< "$answer" | column -t -s $'\t'
    else
      echo "ERROR: $(jq -r '.error."@message" // tostring' <<< "$answer" 2> /dev/null || head -c 400 <<< "$answer")" >&2
      exit 1
    fi
    ;;
  stop) docker rm -f kusto > /dev/null ;;
  *) sed -n '2,3p' "$0" >&2; exit 2 ;;
esac
