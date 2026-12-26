#!/usr/bin/env bash
#
# Refresh turnbase-common's committed copies of gamehost.proto and scanworker.proto from the authoritative
# files in this repository's spec tree.
#
# Each copy is a tracked file rather than a build-time artifact because
# turnbase-common must build from a standalone clone — its CI checks out the
# submodule alone, so nothing in its Maven build may read a path outside the
# repository (ADR-0012, amended by IMP-GATE-02; conventions.md §5).
#
# That buys independence at the cost of drift, and drift here is silent: both
# repositories still compile while the two services disagree on the wire. Hence
# --check, which runs in this repository's pre-push hook.
#
#   scripts/sync-proto.sh            refresh the copies
#   scripts/sync-proto.sh --check    exit 1 if a copy differs
#
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SPECS="docs/specs/internal-grpc"
COPIES="turnbase-common/src/main/proto/turnbase"

# A submodule that was never initialised is not a drift failure: there is simply
# nothing to compare against yet, and saying so beats a diff against /dev/null.
if [[ ! -e "$REPO_ROOT/turnbase-common/.git" ]]; then
  echo "sync-proto: turnbase-common is not checked out; run:" >&2
  echo "  git submodule update --init turnbase-common" >&2
  exit 1
fi

failed=0
for name in gamehost scanworker; do
  source="$SPECS/$name.proto"
  target="$COPIES/$name/v1/$name.proto"
  if [[ ! -f "$REPO_ROOT/$source" ]]; then
    echo "sync-proto: authoritative proto missing: $source" >&2
    exit 1
  fi

  if [[ "${1:-}" != "--check" ]]; then
    mkdir -p "$(dirname "$REPO_ROOT/$target")"
    cp "$REPO_ROOT/$source" "$REPO_ROOT/$target"
    echo "sync-proto: refreshed $target"
    continue
  fi

  if [[ ! -f "$REPO_ROOT/$target" ]]; then
    echo "sync-proto: copy missing: $target" >&2
    failed=1
  # --strip-trailing-cr: both files are pinned to LF by .gitattributes, but an old clone, or a
  # contributor who bypassed them, would otherwise fail on every line of an identical file.
  elif ! diff -u --strip-trailing-cr --label "$source (authoritative)" --label "$target (copy)" \
    "$REPO_ROOT/$source" "$REPO_ROOT/$target" >&2; then
    echo "sync-proto: the copy has drifted from the authoritative proto." >&2
    failed=1
  fi
done

if [[ "${1:-}" != "--check" ]]; then
  echo "sync-proto: commit them in turnbase-common, then bump the submodule ref here."
elif ((failed)); then
  echo "sync-proto: if the spec changed, run scripts/sync-proto.sh and commit the copy." >&2
  echo "sync-proto: if the copy was edited directly, that is the defect: revert it." >&2
  exit 1
else
  echo "sync-proto: the copies match the authoritative protos"
fi
