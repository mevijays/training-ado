#!/usr/bin/env bash
# Simulates blue-green and canary with two containers and a proxy. Needs Docker and the image node-api:1.0.0.
# Usage: ./run.sh start | weight <percent-to-green> | measure | stop
set -euo pipefail
cd "$(dirname "$0")"

write_config() {
  local green=$1 blue=$((100 - $1)) servers=""
  # nginx does not accept weight=0, so leave the server out.
  if [[ $blue -gt 0 ]]; then servers+="server blue:8080 weight=$blue; "; fi
  if [[ $green -gt 0 ]]; then servers+="server green:8080 weight=$green; "; fi
  mkdir -p .run
  printf 'upstream app { %s}\nserver { listen 80; location / { proxy_pass http://app; } }\n' "$servers" > .run/default.conf
}

case "${1:-}" in
  start)
    write_config 0
    docker network create strategies > /dev/null
    docker run -d --name blue --network strategies -e APP_VERSION=blue node-api:1.0.0 > /dev/null
    docker run -d --name green --network strategies -e APP_VERSION=green node-api:1.0.0 > /dev/null
    docker run -d --name proxy --network strategies -p 8088:80 -v "$PWD/.run:/etc/nginx/conf.d:ro" nginx:alpine > /dev/null
    echo "Open http://localhost:8088. All traffic goes to blue."
    ;;
  weight)
    percent=${2:?percent is required}
    if ! [[ $percent =~ ^[0-9]+$ ]] || ((percent > 100)); then echo "Use 0 to 100" >&2; exit 2; fi
    write_config "$percent"
    docker exec proxy nginx -s reload 2> /dev/null
    echo "green now gets $percent% of the traffic"
    ;;
  measure)
    for _ in $(seq 200); do curl -s localhost:8088/ | sed 's/.*"version":"\([^"]*\)".*/\1/'; echo; done | grep . | sort | uniq -c
    ;;
  stop)
    docker rm -f blue green proxy > /dev/null
    docker network rm strategies > /dev/null
    rm -rf .run
    ;;
  *)
    sed -n '2,3p' "$0" >&2
    exit 2
    ;;
esac
