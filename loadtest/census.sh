#!/usr/bin/env bash
# Counts what the services hold at one moment: threads by name prefix for both JVMs, what the game
# sandboxes use, and the Redis keyspace and memory.
# Usage: loadtest/census.sh <run-dir> <label>      writes <run-dir>/census-<label>.txt (and prints it)
# Labels in use: `snapshot` (snapshot.sh), `before` / `peak` / `after` (IMP-M16-10, IMP-M16-15).
# Both images are JRE images without jcmd, so threads come from /proc alone; both JVMs are PID 1.
# A section that cannot be collected prints `<section> unavailable: <reason>` and the script carries on.
set -uo pipefail
DIR="${1:?usage: census.sh <run-dir> <label>}"
LABEL="${2:?usage: census.sh <run-dir> <label>}"
OUT="$DIR/census-$LABEL.txt"
mkdir -p "$DIR"
: > "$OUT"

# section <title> <command...>: runs the command; on failure or empty output writes the `unavailable` line.
section() {
  local title="$1"; shift
  local body rc
  body="$("$@" 2>&1)"; rc=$?
  {
    echo "## $title"
    if [ "$rc" -ne 0 ] || [ -z "$body" ]; then
      echo "$title unavailable: ${body:-no output} (exit $rc)" | head -3
    else
      echo "$body"
    fi
    echo
  } >> "$OUT"
}

# Thread counts by name prefix (digits stripped), most numerous first, with the total.
THREADS='cat /proc/1/task/*/comm | sed "s/[0-9]*//g" | sort | uniq -c | sort -rn | awk "{ n += \$1; print } END { print n \" total\" }"'

threads() { # <deployment> <container>
  kubectl exec "deploy/$1" -c "$2" -- sh -c "$THREADS"
}

redis() { # <redis-cli command words>
  kubectl exec statefulset/turnbase-redis -- sh -c "redis-cli -a \"\$TURNBASE_REDIS_PASSWORD\" $*" 2>/dev/null | tr -d '\r'
}

section "platform threads by name prefix" threads turnbase-platform platform
section "game host threads by name prefix" threads turnbase-gamehost gamehost
# The launcher's cgroup holds every sandbox on the host, so this is what the games use together.
# Its image has no shell, so it is read from outside.
section "game sandboxes: cpu and memory" bash -c "kubectl top pod --containers --no-headers -l app.kubernetes.io/name=gamehost | grep game-sandbox"
section "redis DBSIZE" redis DBSIZE
section "redis INFO keyspace" redis INFO keyspace
section "redis used_memory" bash -c "$(declare -f redis); redis INFO memory | grep -E '^used_memory(_human)?:'"
section "redis commandstats (keys, scan)" bash -c "$(declare -f redis); redis INFO commandstats | grep -E '^cmdstat_(keys|scan):' || echo 'cmdstat_keys, cmdstat_scan: never called'"

cat "$OUT"
