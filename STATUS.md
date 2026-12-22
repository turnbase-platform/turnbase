## Last Session Summary

**Date:** 2026-12-22 (session 301): **`IMP-M22-03` done: the sandbox launcher runs with fewer privileges.**

- **Privileges:** four Linux capabilities instead of six, each with what fails without it, plus seccomp and AppArmor profiles of its own. All in `turnbase-game-host/sandbox/`; `turnbase-platform` holds copies, kept equal by `scripts/sync-sandbox-files.sh`.
- **Tested:** `LauncherPrivilegesIT` attacks from inside the launcher's container (15 cases, all run under AppArmor in CI); `SandboxedGamesIT` passes with exactly the same privileges (32 tests); Tic-Tac-Toe played on the local stack.
- **Found:** without AppArmor, whoever takes over the launcher can change the host kernel's settings. Docker Desktop has no AppArmor, so sandboxes there are for development only ([`game-sandbox.md`](docs/specs/game-host/game-sandbox.md) §4).
- **Image:** 772 MB to 247 MB, no shell; HIGH vulnerabilities 99 to 10, none CRITICAL. The ten are in gVisor's own build (Go 1.27.4); its release of 2026-12-21 does not fix them.
- **Plan changed (owner):** Espresso is removed before the cloud work; ADR-0023 amended.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-07` (sandbox is the default) and `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known defect, not registered:** a room can stay `IN_PROGRESS` after its last player has left. `GraceDeadlineSweepJob.announceOne` commits `lost_announced_at` before it closes the room, and a failed close is never retried.
- **Known test drift:** five specs in `turnbase-frontend/e2e` expect "The game is over." where the UI says "Match over".
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- `IMP-M22-04`: a shorter handler limit, and a bound on the threads slow games hold.
- Then `IMP-M22-07`: sandbox on local Kubernetes, sandbox the default, Espresso and GraalVM removed. It now comes
  **before** the cloud work (owner, 2026-12-22; ADR-0023 amended).
- **Design the deployment part of M22** (ADR-0021), the way M21 was planned. `IMP-M22-05` needs the environment it creates.
- Fix the abandoned-room defect above.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
