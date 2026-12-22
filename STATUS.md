## Last Session Summary

**Date:** 2026-12-22 (session 303): **`IMP-M22-09` done: moves, resyncs and starts stuck in a hanging game no longer block other players' sockets on the platform.** One smaller gap is left (`IMP-M22-10`).

- **Fix:** `GameCallLanes` runs each session's actions and resyncs, and each room's start, one at a time on virtual threads. The thread that read the frame is free at once.
- **Bound:** 16 actions, 64 resyncs and 2 starts may wait. More are refused at once: `ACTION_REJECTED` with the new kind `BUSY`, `RESYNC_FAILED`, `ROOM_UNAVAILABLE_RETRY` ([`game-sandbox.md`](docs/specs/game-host/game-sandbox.md) §6).
- **Tested:** `HangingGamesIT` fails on the old code and passes on the new one: moves and chat in an honest room are answered within one second.
- **Tests repaired:** a recorder in `GameInputServiceIT` was component-scanned into every integration test and replaced three real beans there. Emptying the test database now survives a deadlock with work the previous test left behind.
- **Found:** commands and chat in a room whose start hangs still wait up to 2 s each on a socket thread. Registered as `IMP-M22-10`; the security review waits for it.
- **Found:** the durable per-session input queue the documents describe does not exist (see *Current State*).

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-07` (sandbox is the default) and `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known defect, not registered:** a room can stay `IN_PROGRESS` after its last player has left. `GraceDeadlineSweepJob.announceOne` commits `lost_announced_at` before it closes the room, and a failed close is never retried.
- **Known defect, not registered:** nothing writes `queue:{sessionId}`; the platform only deletes it. `platform-architecture.md` FR-ROUTE-001 and FR-ROUTE-003 require a queue that survives a restart, and `game-host-internals.md` §9 and `room-lifecycle.md` §1.4 describe recovery from it. An action waiting when a platform pod dies is lost. Owner's decision: build it, or change the requirement.
- **Known test drift:** five specs in `turnbase-frontend/e2e` expect "The game is over." where the UI says "Match over".
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- `IMP-M22-10` (small): the same for commands and chat in a room whose start hangs.
- `IMP-M22-07`: sandbox on local Kubernetes, sandbox the default, Espresso and GraalVM removed. It now comes
  **before** the cloud work (owner, 2026-12-22; ADR-0023 amended).
- **Design the deployment part of M22** (ADR-0021), the way M21 was planned. `IMP-M22-05` needs the environment it creates.
- Fix the abandoned-room defect above.
- Decide on the missing input queue above.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
