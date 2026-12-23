## Last Session Summary

**Date:** 2026-12-23 (session 306): **`IMP-M22-06` done: what each sandbox uses and why it died is in Prometheus, seen from outside the sandbox.**

- **Metrics:** memory and CPU per sandbox, and deaths with game, reason and system call. The Game Host asks the launcher over a second Unix socket; the launcher still has no network.
- **The forbidden call has a name.** Neither gVisor's metrics nor its monitoring feed report it, only its debug log does. The launcher keeps the last 64 KB of that log in memory.
- **Alerts:** one rules file for Compose and the Helm chart, tested in the pipeline. New: `SandboxesNotWatched`, when the launcher stops answering.
- **Tried for real:** in Compose, a Tic-Tac-Toe changed to start a program raised `GameMadeForbiddenCall` with its id and `clone`. In kind, the chart's Prometheus found stand-in Game Host pods and raised the same alert. The whole chart was not installed this time.
- **Not there:** the chart's Grafana has no dashboards; Compose's has.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Nothing in M22 can go on without the cloud.** `IMP-M22-05` and `IMP-M22-08` are the open items.
- **Postponed by the owner, do not start:** the deployment. It still lacks the server's setup, a Compose file fit for the internet, a deployment command, the backup job and a tested restore. `IMP-M22-05` waits for it, and `IMP-M22-08` for `IMP-M22-05`.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
