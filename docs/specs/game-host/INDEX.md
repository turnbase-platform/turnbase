# Game Host & Execution Internals

Implementation-level design of the **Game Host** service and the **Orchestration
Service execution pipeline** that pairs with it — the server-side realization of the
[internal gRPC contract](../internal-grpc/INDEX.md) and the developer-facing
[GDK API](../gdk-api/INDEX.md).

## Scope

How a Java game backend is run in isolation (a gVisor sandbox per room, or Espresso
as long as that is the default), invoked through the GDK Host, has its state serialized and persisted, and how the
resulting effects are delivered exactly once — across normal operation, timeouts,
failures, and crashes. Realizes the FR-CTX/FR-SESS/FR-LOAD/FR-REG/FR-ORCH/FR-ROUTE/
FR-DELIVER/FR-FAIL/FR-SEC/FR-OBS requirements of
`docs/requirements/platform-architecture.md`.

## Files

| File | Topic |
|------|-------|
| [game-sandbox.md](game-sandbox.md) | The gVisor sandbox runtime (ADR-0023): launcher, pool, limits, system-call filter, the pipe and what is checked on it, failure mapping, recovery, monitoring, configuration. Not the default until `IMP-M22-07` |
| [game-host-internals.md](game-host-internals.md) | What both runtimes share, and the Espresso runtime: process/isolation topology, the GDK Host (guest bridge + host shim) and JSON serialization boundary, FR-CTX→mechanism mapping, context/session/instance model, artifact loading, the shared Redis session record, sequencing/idempotency/crash-recovery (GAME-B2), effect fan-out (GAME-B1 exec half), timeouts & failure mapping, registration/health, observability, config, testing |

## Key Decisions

- **Runtime model (ADR-0023):** every game is untrusted and runs in a gVisor sandbox of its own,
  one per room, made by a launcher outside the Game Host. **Espresso remains the default until
  `IMP-M22-07`**: one GraalVM CE 21 host JVM with one Espresso `Context` per game version,
  shared by its sessions.
- **Isolation:** the sandbox has no network, no writable disk, no secrets and hard limits, and
  the Game Host treats its replies as hostile. Espresso on CE isolates heaps and contains
  `System.exit` but leaks filesystem, network and memory to the container around it, which is
  why it may run official games only.
- **GDK Host is two halves:** a guest bridge jar (GDK API classes + Jackson +
  context/result impls) on the guest classpath, and a host shim that exchanges only
  JSON strings/primitives across the boundary. The host stays fully game-agnostic.
- **Canonical state = serialized JSON**, held in host memory + Redis; the guest
  (de)serializes per invocation. The serialization engine is a **shared component**
  reused by the test harness/upload validator (structural GRMP-F4 round-trip test).
- **One `TurnBaseGame` instance per session.**
- **Crash-recovery correctness (GAME-B2):** an atomic Redis session record
  `{stateJson, lastAppliedSequence, lastEffects}`, idempotent `CreateSession`, and
  `sequence`-keyed replay give exactly-once application + at-least-once delivery.
- **Scope seam:** covers the execution pipeline end-to-end down to *"hand effect to
  the WebSocket Gateway with recipient set + sequence"*; the client-facing STOMP
  topics/envelope are the game-session WebSocket spec (GAME-B1, planned).
