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
TARGET="turnbase-platform/deploy/compose/sandbox"
FILES=(launcher.yml seccomp.json apparmor)

cd "$REPO_ROOT"

for repo in turnbase-game-host turnbase-platform; do
  if [[ ! -e "$repo/.git" ]]; then
    echo "sync-sandbox-files: $repo is not checked out; run: git submodule update --init $repo" >&2
    exit 1
  fi
done

if [[ "${1:-}" == "--check" ]]; then
  fail=0
  for file in "${FILES[@]}"; do
    diff -u --strip-trailing-cr "$SOURCE/$file" "$TARGET/$file" >&2 || fail=1
  done
  if [[ $fail -ne 0 ]]; then
    echo "sync-sandbox-files: a copy differs. Change $SOURCE, then run scripts/sync-sandbox-files.sh." >&2
    exit 1
  fi
  echo "sync-sandbox-files: copies match $SOURCE"
  exit 0
fi

mkdir -p "$TARGET"
for file in "${FILES[@]}"; do
  cp "$SOURCE/$file" "$TARGET/$file"
done
echo "sync-sandbox-files: refreshed $TARGET; commit it in turnbase-platform, then bump the ref here."
