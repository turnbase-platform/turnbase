#!/usr/bin/env bash
# Measures what creating, joining and leaving a room costs the database, for one platform image and one pool size.
#   loadtest/room-churn.sh IMAGE POOL OUT_DIR
# Env: LEVELS (16,64,128), STEP_SECONDS (20), SETTLE_SECONDS (5), WARMUP_SECONDS (20).
# It starts its own Compose project, turnbase-churn, and leaves it running so that the next image is measured against
# the same database. It needs 8 free CPUs, turnbase-platform/deploy/compose/.env and the seed bundles.
# Remove the project when done: docker compose -p turnbase-churn down -v
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=$(dirname "$here")
[[ $# -eq 3 ]] || { sed -n '2,8p' "$0" >&2; exit 2; }
export CHURN_IMAGE=$1 CHURN_POOL=$2
out=$3
levels=${LEVELS:-16,64,128}
project=turnbase-churn
compose=(docker compose -p "$project" -f "$root/turnbase-platform/deploy/compose/docker-compose.yml" -f "$here/compose/docker-compose.churn.yml")
mkdir -p "$out"
out=$(cd "$out" && pwd)

"${compose[@]}" up -d --wait postgres redis platform >"$out/up.log" 2>&1 || { tail -20 "$out/up.log" >&2; exit 1; }
ip=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$project-platform-1")

sql() { "${compose[@]}" exec -T postgres psql -X -q -U turnbase_owner -d turnbase -At -F $'\t' "$@"; }
metrics() { "${compose[@]}" exec -T platform curl -fsS http://127.0.0.1:8081/actuator/prometheus; }
k6() { # SCENARIO [k6 options]; the environment is passed on
  local scenario=$1
  shift
  docker run --rm --cpuset-cpus 7 --user "$(id -u):$(id -g)" --network "${project}_default" -v "$here:/loadtest:ro" -v "$out:/out" \
    -e BASE_URL=http://turnbase.localhost:8080 -e "HOST_IP=$ip" -e "USERS=$users" -e "LEVELS=$levels" \
    -e "STEP_SECONDS=${STEP_SECONDS:-20}" -e "SETTLE_SECONDS=${SETTLE_SECONDS:-5}" "$@" grafana/k6:latest run --quiet "/loadtest/scenarios/$scenario.js"
}

highest=$(tr , '\n' <<<"$levels" | sort -n | tail -1)
users=$((2 * highest))
have=$(sql -c "select count(*) from app_user where username like 'lt-%'")
((have >= users)) || k6 provision >"$out/provision.log" 2>&1

# The JVM compiles the hot path first; that is not what is compared.
levels_measured=$levels
levels=$highest
STEP_SECONDS=${WARMUP_SECONDS:-20} SETTLE_SECONDS=0 k6 room-churn >"$out/warmup.log" 2>&1 || true
levels=$levels_measured

sql -c 'create extension if not exists pg_stat_statements' -c 'select pg_stat_statements_reset()' >/dev/null
metrics >"$out/metrics-before.txt"
docker stats --format '{{.Name}} {{.CPUPerc}}' "$project-postgres-1" "$project-platform-1" >"$out/cpu.txt" 2>/dev/null &
stats=$!
trap 'kill "$stats" 2>/dev/null || true' EXIT
code=0
k6 room-churn -e K6_SUMMARY_EXPORT=/out/summary.json >"$out/k6.log" 2>&1 || code=$?
# 99: a threshold was crossed, a normal result.
((code == 0 || code == 99)) || { tail -20 "$out/k6.log" >&2; exit "$code"; }
metrics >"$out/metrics-after.txt"
sql -c "select calls, round(total_exec_time::numeric, 1), rows, regexp_replace(query, '\s+', ' ', 'g') from pg_stat_statements
         order by total_exec_time desc limit 60" >"$out/statements.tsv"
python3 "$here/room-churn-table.py" "$out" "$levels" "${STEP_SECONDS:-20}" "${SETTLE_SECONDS:-5}"
