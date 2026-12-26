# Internal gRPC Specifications

Service-to-service gRPC contracts between platform backend components. These are
**internal** protocols, not client-facing APIs (client-facing protocols live in
[../api-design/](../api-design/INDEX.md)).

## Scope

The internal protocols that connect the Orchestration Service (a domain within the
Platform Monolith) to the Game Host service for game session execution: session
lifecycle, input dispatch, effect return, and Game Host registration/health. A second, small contract
connects the platform to the scan workers that check uploaded games.

The **server side** of this contract — how the Game Host actually loads game code,
invokes it, persists state, and how effects are delivered — is designed in
[../game-host/](../game-host/INDEX.md).

## Files

| File | Topic |
|------|-------|
| [gamehost.proto](gamehost.proto) | proto3 definition of the `GameHostService` (dispatch) and `GameHostRegistryService` (control) services |
| [scanworker.proto](scanworker.proto) | proto3 definition of the `ScanWorkerService`, which checks uploaded games |
| [platform-scanworker-protocol.md](platform-scanworker-protocol.md) | One call per scan, which failures use up an attempt, and why a worker's answer is not trusted |
| [buf.yaml](buf.yaml) | buf module config for validating/linting the proto (STANDARD ruleset) |
| [orchestration-gamehost-protocol.md](orchestration-gamehost-protocol.md) | Design rationale, topology decision, processing/idempotency semantics, error model, message-size and security/observability rules |

## Key Decisions

- **Topology:** dual service with unary dispatch. Game Host serves the dispatch RPCs (Orchestration is client, dialing the pod from the Redis routing table); Orchestration serves the registry RPCs (Game Host is client, dialing a stable ClusterIP). Chosen over a single Game-Host-initiated bidi stream, which would pin sessions to one Orchestration replica and break statelessness (FR-ORCH-002/006/007).
- **Channel of record is Redis, not the connection** — gRPC connections are disposable; any Orchestration replica can route any input.
- **Unary, atomic responses** — one input in, one ordered effect list out, matching the synchronous game handler; per-session ordering enforced by the platform instance that owns the room, not the transport.
- **Per-session `sequence` numbers** make a repeated dispatch harmless (at-most-once application), plus a Redis delivery watermark for exactly-once delivery.
- **`Resync` is the one read-only RPC** — it composes a single viewer's current view of the game and mutates nothing: no sequence, no queue entry, no state write, no watermark advance. It is how an attaching client (game start, reconnect, late join) catches up, and it exists because the platform is forbidden to read game state and so cannot compose a per-viewer snapshot itself.
- **Two-tier error model** — transport failures via gRPC status codes (reroutable); game-code failures in-band via `ProcessStatus.FAILED` + typed `GameFailure` (retry-limited).
- **Game state never crosses this wire**; all game-defined payloads are opaque `bytes`.
