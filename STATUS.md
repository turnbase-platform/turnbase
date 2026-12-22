## Last Session Summary

**Date:** 2026-12-22 (session 303): **`IMP-M22-09` and `IMP-M22-10` done: nothing that waits for a hanging game, or for its room, holds the socket threads other players need.**

- **`IMP-M22-09`:** `GameCallLanes` runs each session's actions and resyncs, and each room's start, one at a time on virtual threads. 16 actions, 64 resyncs and 2 starts may wait; more are refused at once ([`game-sandbox.md`](docs/specs/game-host/game-sandbox.md) §6).
- **`IMP-M22-10`:** room commands, chat, and sockets that open or close wait in a lane of their own room (`RoomLane`). `HangingGamesIT` fails on the old code for both items and passes on the new one.
- **Fixed on the way:** a room could stay `IN_PROGRESS` for good after its last player had left; the deadline sweep now closes such rooms. A disconnect that met a locked room was lost after two seconds; it now waits. `GamePathQueryCostIT` no longer depends on when PostgreSQL gathers statistics.
- **Decided (owner):** a move may be lost when a platform instance or a Game Host dies; the game state may not. The documents promised a stored queue that never existed; FR-ROUTE-001 and FR-ROUTE-003 changed ([`platform-architecture.md`](docs/requirements/platform-architecture.md)).
- **Found:** a `player_left` can be overtaken by a move and then never reaches the game. Registered as `IMP-M22-11`, from reading the code.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-07` (sandbox is the default) and `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known test drift:** five specs in `turnbase-frontend/e2e` expect "The game is over." where the UI says "Match over".
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- `IMP-M22-07` (owner, 2026-12-22): sandbox on local Kubernetes, sandbox the default, Espresso and GraalVM removed. It now comes
  **before** the cloud work (owner, 2026-12-22; ADR-0023 amended).
- **Design the deployment part of M22** (ADR-0021), the way M21 was planned. `IMP-M22-05` needs the environment it creates.
- `IMP-M22-11` (small): `player_left` overtaken by a move.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
