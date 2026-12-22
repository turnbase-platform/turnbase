#!/usr/bin/env bash
#
# Refresh turnbase-platform's copies of the files that say how the game sandbox launcher's container
# runs (IMP-M22-03): its compose service, its seccomp profile and its AppArmor profile. They are
# authoritative in turnbase-game-host/sandbox/, next to the launcher and to the tests that start it
# with them. Compose needs them in turnbase-platform, which is checked out alone by its CI
# (conventions.md §5).
#
# A copy that drifts would give the launcher privileges that nothing tests. Hence --check.
#
#   scripts/sync-sandbox-files.sh            refresh the copies
#   scripts/sync-sandbox-files.sh --check    exit 1 if a copy differs
#
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="turnbase-game-host/sandbox"
COMPOSE="turnbase-platform/deploy/compose/sandbox"
CHART="turnbase-platform/deploy/helm/turnbase/files"
# source file, then its copy
COPIES=(
  "launcher.yml $COMPOSE/launcher.yml"
  "seccomp.json $COMPOSE/seccomp.json"
  "apparmor $COMPOSE/apparmor"
  "seccomp.json $CHART/sandbox-seccomp.json" # a chart can only read files below its own directory
)

cd "$REPO_ROOT"

for repo in turnbase-game-host turnbase-platform; do
  if [[ ! -e "$repo/.git" ]]; then
    echo "sync-sandbox-files: $repo is not checked out; run: git submodule update --init $repo" >&2
    exit 1
  fi
done

if [[ "${1:-}" == "--check" ]]; then
  fail=0
  for copy in "${COPIES[@]}"; do
    read -r file target <<<"$copy"
    diff -u --strip-trailing-cr "$SOURCE/$file" "$target" >&2 || fail=1
  done
  if [[ $fail -ne 0 ]]; then
    echo "sync-sandbox-files: a copy differs. Change $SOURCE, then run scripts/sync-sandbox-files.sh." >&2
    exit 1
  fi
  echo "sync-sandbox-files: copies match $SOURCE"
  exit 0
fi

mkdir -p "$COMPOSE" "$CHART"
for copy in "${COPIES[@]}"; do
  read -r file target <<<"$copy"
  cp "$SOURCE/$file" "$target"
done
echo "sync-sandbox-files: refreshed the copies in $COMPOSE and $CHART; commit it in turnbase-platform, then bump the ref here."
