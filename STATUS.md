## Last Session Summary

**Date:** 2026-12-22 (session 303): **`IMP-M22-07`, `-09`, `-10` and `-11` done: the gVisor sandbox is the only way a game runs, on a developer's machine, in compose and on Kubernetes; Espresso and GraalVM are gone.**

- **`IMP-M22-07`:** every repository builds on Temurin 21. Compose starts the sandbox launcher itself, without an overlay; Helm runs it as a native sidecar. On local Kubernetes a whole game was played and the attack games were stopped. A Game Host holds 50 rooms by default (was 100).
- **`IMP-M22-09`, `-10`:** calls into a game, and everything that waits for a room, wait in bounded lanes of that session or room, never on the socket threads other players need.
- **Decided (owner):** a move may be lost when a platform instance or a Game Host dies; the game state may not (FR-ROUTE-001 and FR-ROUTE-003 in [`platform-architecture.md`](docs/requirements/platform-architecture.md)).
- **Fixed on the way:** rooms that stayed `IN_PROGRESS` after the last player had left; disconnects lost at a locked room; the end-to-end specs, which predated the immersive room, all pass again; the Room menu button was clipped by one pixel; `spotless:apply` did not run at the root of `turnbase-sdk`.
- **`IMP-M22-11`:** a `player_left` and a move can no longer make each other disappear. The Game Host answers `OUT_OF_RANGE` for an input that a later one overtook, and the platform sends it again under a new sequence.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Design the deployment part of M22** (ADR-0021), the way M21 was planned. `IMP-M22-05` needs the environment it creates.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
