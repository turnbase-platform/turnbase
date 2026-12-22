## Last Session Summary

**Date:** 2026-12-22 (session 302): **`IMP-M22-04` done: games that hang can no longer slow down the other rooms on a Game Host in sandbox mode (not the default yet).**

- **Limit:** a game has 5 s to answer instead of 30 s. The platform's own deadline stays at 35 s, because the same call may first have to start the game.
- **Bound:** at most 8 calls may be slow (over one second) at a time. With none free, the next slow room's sandbox is destroyed at once. Callers waiting for a busy room are bounded too, and refused with `ABORTED` ([`game-sandbox.md`](docs/specs/game-host/game-sandbox.md) §6).
- **Tested with real gVisor:** five hanging rooms against a bound of two, and an honest move still answered within one second; ten resyncs to one hanging room, nine refused.
- **Found:** Espresso never enforced the handler limit, although the documents said so. They now say it does not; `IMP-M22-07` removes Espresso.
- **Found:** the platform has the same weakness on its own threads. Registered as `IMP-M22-09`, from reading the code, not yet shown by a test.
- **Found:** the platform puts up to 100 sessions on a host, a launcher takes 16 sandboxes. Noted under `IMP-M22-07`.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-07` (sandbox is the default) and `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known defect, not registered:** a room can stay `IN_PROGRESS` after its last player has left. `GraceDeadlineSweepJob.announceOne` commits `lost_announced_at` before it closes the room, and a failed close is never retried.
- **Known test drift:** five specs in `turnbase-frontend/e2e` expect "The game is over." where the UI says "Match over".
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- `IMP-M22-09`: the same bound for the platform's threads.
- Then `IMP-M22-07`: sandbox on local Kubernetes, sandbox the default, Espresso and GraalVM removed. It now comes
  **before** the cloud work (owner, 2026-12-22; ADR-0023 amended).
- **Design the deployment part of M22** (ADR-0021), the way M21 was planned. `IMP-M22-05` needs the environment it creates.
- Fix the abandoned-room defect above.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
