# Game Host & Execution Internals

Implementation-level design for the **Game Host** service and the **Orchestration
Service execution pipeline** that pairs with it: how a Java game backend is loaded
into a sandbox, invoked through the GDK Host, has its state persisted, and
how the resulting effects are delivered exactly once — across normal operation,
timeouts, failures, and crashes.

> **What runs a game** is in [`game-sandbox.md`](game-sandbox.md): one gVisor sandbox per room, never this process
> ([ADR-0023](../../decisions/0023-every-game-in-its-own-gvisor-sandbox.md)). Until `IMP-M22-07` games ran in GraalVM
> Espresso contexts inside the Game Host. What was specific to that is gone from this document; section numbers were kept,
> because other documents cite them. ADR-0005, ADR-0018 and ADR-0019 hold the reasoning and the measurements.

This spec realizes the *server side* of
[`../internal-grpc/gamehost.proto`](../internal-grpc/gamehost.proto) and the
Game-Host / Orchestration halves of the platform-architecture requirements. It is
the document that closes review blockers **GAME-I1/I2** (Game Host internals),
**GAME-B2** (crash-recovery double-apply), and the execution-pipeline half of
**GAME-B1** (effect delivery).

- **Requirements:** `docs/requirements/platform-architecture.md`
  (FR-CTX-*, FR-SESS-*, FR-LOAD-*, FR-REG-*, FR-ORCH-*, FR-ROUTE-*, FR-DELIVER-*,
  FR-FAIL-*, FR-SEC-*, FR-OBS-*, NFR-*).
- **Contract realized:** [`../internal-grpc/gamehost.proto`](../internal-grpc/gamehost.proto)
  and [`../internal-grpc/orchestration-gamehost-protocol.md`](../internal-grpc/orchestration-gamehost-protocol.md).
- **Developer surface honored:** [`../gdk-api/backend-gdk-api.md`](../gdk-api/backend-gdk-api.md)
  (`TurnBaseGame`, effects, `GameOutcome`, determinism contract).
- **Decisions:** [`../../decisions/INDEX.md`](../../decisions/INDEX.md) — ADR-0023 (one gVisor sandbox per room), ADR-0018
  (retries when a start fails).

---

## 1. Scope & seams

**In scope**

- Game Host process internals: session & instance model (FR-SESS-*), the GDK Host (host side + guest bridge) and
  the JSON serialization boundary, artifact loading (FR-LOAD-*), registration/health (FR-REG-*), observability (FR-OBS-*).
- The Orchestration Service **execution pipeline**: per-session action queue and
  sequence allocation (FR-ROUTE-*), the idempotency/exactly-once machinery
  (FR-FAIL-004), Game Host selection & routing (FR-ORCH-*), effect fan-out to the
  WebSocket Gateway (FR-DELIVER-*), failure & crash recovery (FR-FAIL-*).
- The **shared Redis session record** contract co-owned by both services (§8).

**Out of scope (seams to other specs)**

| Seam | Owned by |
|------|----------|
| The gRPC message shapes, topology, error-model, message-size rules | [`../internal-grpc/`](../internal-grpc/INDEX.md) (settled) |
| The `TurnBaseGame` API, contexts, effects, `GameOutcome`, determinism rules | [`../gdk-api/backend-gdk-api.md`](../gdk-api/backend-gdk-api.md) (settled) |
| **Client-facing** realization of effect delivery — STOMP topics, `/user/queue/game`, the game-event envelope/catalogue, client-side dedup by `(sequence, index)`, the `Resync`-based catch-up flow, action-send authorization | [`../api-design/websocket.md` § Game Session Protocol](../api-design/websocket.md#game-session-protocol) (GAME-B1/I4/I6) — this spec stops at *"Orchestration hands effect E to the WebSocket Gateway, addressed to recipient set R, tagged with `sequence` N"* |
| The sandbox and its launcher (FR-CTX-*), limits, failures of a sandbox | [`game-sandbox.md`](game-sandbox.md) |
| Cluster provisioning, NetworkPolicy YAML, IaC | [`../deployment/`](../deployment/INDEX.md) — this spec states the *required container properties* (§4) but not how they are provisioned |
| Manifest validation, bundle/upload pipeline | [`../manifest/`](../manifest/INDEX.md) + upload-pipeline spec (planned) |

**Trust posture (ADR-0023).** No game is trusted, official ones included. The boundary is the gVisor sandbox; the Game Host
treats everything that comes out of one as written by an attacker.

---

## 2. Architecture at a glance

```
          Platform Monolith                                Game Host pod
 ┌─────────────────────────────────┐          ┌───────────────────────────────────────────────┐
 │  Orchestration Service (domain) │   gRPC   │ Game Host container (Java 21)                 │
 │  ┌───────────────────────────┐  │ dispatch │  GameHostService (server)                     │
 │  │ per-session lanes,        │──┼──────────┼─► SessionDispatcher ─► GameSandbox per room ┐ │
 │  │ sequence, routing (Redis) │  │  (mTLS)  │  GameHostRegistryService (client)           │ │
 │  └───────────────────────────┘  │          └─────────────────────────────────────────────┼─┘
 │  ┌───────────────────────────┐  │ registry │ Launcher container       Unix socket        │
 │  │ GameHostRegistryService   │◄─┼──────────┤  ┌─ gVisor: chess@1.4, room A ─┐ ◄──────────┤
 │  │ (server)                  │  │          │  ├─ gVisor: chess@1.4, room B ─┤ ◄──────────┤
 │  └───────────────────────────┘  │          │  └─ gVisor: catan@2.0, room C ─┘ ◄──────────┘
 │  effect fan-out (FR-DELIVER) ───┼─► WS     └───────────────────────────────────────────────┘
 └───────────────┬─────────────────┘                 │ artifact fetch        │ state persist
                 │                                   ▼                       ▼
                 └──────────── Redis ◄──────  Artifact Store           Redis (session record)
            (routing, sequence, watermark,    (local FS / MinIO / S3)
             session record, liveness lease)
```

- **Host process** — stock Java 21. Serves `GameHostService`
  (dispatch), is a *client* of `GameHostRegistryService` (control), and talks to
  Redis + Artifact Store. One host process per pod.
- **Guest** — one gVisor sandbox per session, started by the launcher beside the host (`game-sandbox.md`). A
  `ContextKey` = `(game_id, game_version)` names what a session plays; rooms of the same version share nothing.
- **Channel of record is Redis, not the gRPC connection** (per the protocol doc).

---

## 3. The GDK Host — guest bridge + host side

The GDK Host is the platform-internal layer that translates between the gRPC
messages and the developer's `TurnBaseGame`. It straddles the host/guest boundary
in two halves.

### 3.1 Host side

`GameSandbox` holds one session's connection to its sandbox, sends the calls of §3.3 as frames (`game-sandbox.md` §5) and
enforces their deadlines. `EnvelopeCodec` turns the replies into platform types. Neither touches a game class; only **JSON
strings, primitives, and byte arrays** cross.

### 3.2 Guest bridge (inside the sandbox)

A **platform-authored** jar on the class path of the process in the sandbox. It carries:

- the compiled **GDK API classes** (`io.turnbase.gdk.*`) — so the game's
  `implements TurnBaseGame` resolves at load time. *The developer's JAR must not
  bundle these* (`provided`/`compileOnly` scope, FR-GDK-014, upload check
  FR-UPLOAD-005);
- the **serialization engine** (Jackson + platform ObjectMapper config, §5);
- the concrete GDK context/result/parameter/effect implementations;
- an **invocation entrypoint** whose methods take/return the platform JSON envelope
  (§3.3).

Because Jackson runs *guest-side*, it reflects the game's own state/action/payload
classes (which live only on the guest classpath) natively — the host never needs
to see them.

### 3.3 The guest-boundary call interface

The host invokes these guest-bridge methods (all arguments and returns are
`String`/primitive, never rich objects):

| Method | Inputs (JSON/primitive) | Returns |
|--------|-------------------------|---------|
| `createSession(sessionId, entryPointFqcn, teamsJson, parametersJson)` | entry-class FQCN + roster + materialized params | `InvocationEnvelope` |
| `processAction(sessionId, stateJson, playerJson, payloadJson)` | current state + action | `InvocationEnvelope` |
| `processPlayerJoined(sessionId, stateJson, playerJson)` | current state + joiner | `InvocationEnvelope` |
| `processPlayerLeft(sessionId, stateJson, playerJson, reason)` | current state + leaver | `InvocationEnvelope` |
| `resync(sessionId, stateJson, viewerJson, role)` | current state + viewer | `ViewEnvelope` |
| `restoreSession(sessionId, entryPointFqcn)` | entry-class FQCN only, from the Redis record's `entryPointFqcn` (§8.1) | `void` |

**`restoreSession` exists for crash recovery only** (§9.3) — a Game Host that has no live guest-side
instance for a `sessionId` (a fresh process, or a new sandbox after the old one was lost) but finds a session
record in Redis calls it once before the first `processAction`/`processPlayerJoined`/
`processPlayerLeft`/`resync` for that session. It instantiates the entry class and populates the
guest bridge's session map exactly as `createSession` does, but **does not call `onInit`** — the
state it will operate on is the persisted `stateJson`, not a freshly-initialized one, and re-running
`onInit` on a session already mid-game would violate the same idempotency guarantee `onInit` itself
depends on. A host that already holds a live instance for the session (the common case — no crash)
never calls it.

`teamsJson`, `playerJson`, and the `GameOutcome` in the envelope are **platform
types** (mirroring the proto `Team`/`PlayerRef`/`GameOutcome`) serialized with a
platform-fixed schema the host also understands. Everything game-defined —
`stateJson`, action `payloadJson`, effect payloads, `resultsPayload` — is an
**opaque JSON string** the host copies verbatim into proto `bytes` (UTF-8).

`entryPointFqcn` is a plain string, not JSON — the host passes
`CreateSessionRequest.entry_point_fqcn` straight through unparsed (IMP-GATE-79). It is
resolved inside the sandbox, because only the bridge has the game's class loader.

**`InvocationEnvelope`** (a platform schema, JSON):

```jsonc
{
  "status": "OK" | "FAILED",
  "failureKind": "HANDLER_EXCEPTION" | "MALFORMED_OUTPUT" | "STATE_TOO_LARGE",  // FAILED only
  "message": "diagnostic for platform logs (never shown to players)",           // FAILED only
  "stateJson": "…",              // next state, opaque; OK only
  "effects": [                   // ordered; OK only
    { "type": "BROADCAST",      "payloadJson": "…" },
    { "type": "SEND_TO_PLAYER", "playerId": "uuid", "payloadJson": "…" },
    { "type": "SEND_TO_TEAM",   "teamId": "uuid",   "payloadJson": "…" },
    { "type": "LOG",            "text": "…" },
    { "type": "GAME_OVER",      "outcome": { … }, "resultsPayloadJson": "…" }
  ]
}
```

**`ViewEnvelope`** (the read-only `resync` reply — FR-IN-006):

```jsonc
{
  "status": "OK" | "FAILED",
  "failureKind": "HANDLER_EXCEPTION" | "MALFORMED_OUTPUT",  // FAILED only
  "message": "diagnostic for platform logs",                // FAILED only
  "viewJson": "…"    // opaque per-viewer view; OK only. No state, no effects.
}
```

The host parses this platform envelope and maps `effects[]` to the proto
`Effect` oneof by an **exhaustive switch** (guaranteed exhaustive because `Effect`
is sealed in the GDK — FR-EFF), `stateJson` to the retained/persisted state bytes,
and `outcome` structurally to proto `GameOutcome`. **State never crosses the gRPC
wire** (FR-RESP-001a, CON-006).

### 3.4 Parameter materialization (GAME-I5)

`parametersJson` is a flat JSON object of `key → value` with **every declared
parameter present** — the Orchestration Service materializes manifest defaults
before `CreateSession` so `GameParameters` getters never see an absent key
(backend-gdk-api §5). The guest bridge wraps this object in a `GameParameters`
implementation whose typed getters (`getInt`/`getEnum`/…) read it, throwing
`ParameterAccessException` on type mismatch / unknown key.

### 3.5 Seed derivation

`InitContext.seed()` (backend-gdk-api §4) is derived **by the GDK Host** from `session_id`, not
generated: `seed = the low 64 bits of SHA-256(session_id)`. Nothing is added to
`CreateSessionRequest` and nothing is persisted, because the session id is already assigned by
Orchestration, already unique per game instance, and already stable across an RPC retry — so a
derived seed inherits all three properties for free.

A generated seed would need a home. Stored on the Game Host it is lost with the pod; stored in
Redis it becomes a second writer to the `session:{id}` record §9.1 reserves for the Game Host
alone; added to the proto it becomes a value Orchestration must persist and re-send identically on
every retry, which is a durability problem invented to solve a naming one.

The derivation must be stable across Game Host versions — a game's initial state is established
once at `onInit` and never recomputed, so a changed derivation cannot corrupt a live session, but
it would make the fixture games of §16 and the harness round trip
(`../gdk-api/test-harness.md` §6) non-reproducible.

### 3.6 Where the two halves are built

§3.2 and §5 say the serialization engine is "one module reused by" the guest bridge, the test harness
and the upload validator, and neither says *which repository builds it* — while the repository graph
(`conventions.md` §5) has three consumers in three repositories and no edge that lets two of them
share code with the third. Resolved (`IMP-GATE-69`):

| Artifact | Built by | Coordinates | Contents |
|----------|----------|-------------|----------|
| **Serialization component** | `turnbase-sdk` | `io.github.turnbase-platform:turnbase-serialization` | The platform `ObjectMapper` configuration, the serialize → deserialize → re-serialize round-trip routine, the §5 size-limit checks, and a Jackson-free **capability descriptor** (which types the configured mapper can and cannot bind — the table `bundle-format.md` §4.4 reads). Package `io.turnbase.serialization`. |
| **Guest bridge JAR** | `turnbase-game-host` | none — a file inside the sandbox image, not published | `io.turnbase.gdk.*` (from `turnbase-sdk`), the serialization component, Jackson, and the §3.2 implementations and §3.3 entrypoint. Sources live in package `io.turnbase.gamehost.bridge`, of which the host uses nothing that runs a game. |

**Why the SDK repository.** It is the only repository all three consumers can already depend on:
`turnbase-game-host` depends on it today, the harness (`io.github.turnbase-platform:turnbase-harness`) is published
from it, and `turnbase-sdk` may depend on neither `turnbase-common` nor `turnbase-game-host`
(its own `CLAUDE.md`), which rules out both of the other homes. It is a **separate artifact from
`io.github.turnbase-platform:turnbase-sdk`** because that jar is what developers compile against with `provided`
scope; Jackson and the engine are not part of the API they are promised (NFR-COMPAT-001) and must not
arrive on their compile classpath through it.

**The guest bridge is built by the Game Host** because it ships in the sandbox image, which is built from the
same commit (`bundle-format.md` §6.1: the range is a property of the deployed bridge). It is a second
artifact of the same Maven module — a shaded jar of `io.turnbase.gamehost.bridge`,
`turnbase-sdk`, `turnbase-serialization` and Jackson — **without relocation**: the game's own classes
resolve `io.turnbase.gdk.*` and `com.fasterxml.jackson.annotation.*` by their real names, and
relocating either breaks `implements TurnBaseGame` and `@JsonProperty` (`bundle-format.md` F4 exists
because that overlap is real).

**Consequence for the platform.** `StateSerializabilityAnalyzer` (`IMP-M4-03`) currently hardcodes the
capability knowledge because this artifact did not exist. It should read the capability descriptor
instead; that follow-up is recorded on `IMP-M4-03`, not scheduled as its own item, and does not gate
anything.

---

## 4. Isolation

How every FR-CTX and FR-SEC requirement about a game is met: [`game-sandbox.md`](game-sandbox.md) §3 to §5. Nothing in this
process isolates a game, because no game runs in it.

### 4.1 Properties of the Game Host's own container

It holds what a game must never reach: Redis and artifact store credentials and the network. It runs as a non-root user
(FR-SEC-004) and needs no extra privilege. A read-only root file system with one `tmpfs` for the artifact cache (FR-SEC-003)
and an egress policy that allows only Orchestration, Artifact Store and Redis (FR-SEC-002) are **required and not provisioned
yet**: neither the Compose stack nor the Helm chart sets them.

---

## 5. Serialization engine (shared component — GRMP-F4)

- **Format:** JSON via Jackson (CON-004, FR-GDK-013). State types and payloads are
  plain JSON-serializable records/POJOs; developers write **no** serialization code.
- **Where it runs:** entirely **guest-side**, inside the bridge, over guest classes.
- **Shared artifact.** The exact ObjectMapper configuration and the round-trip
  serialize↔deserialize logic live in **one module** — `io.github.turnbase-platform:turnbase-serialization`,
  built by `turnbase-sdk` (§3.6) — reused by (a) the guest bridge
  and (b) the local test harness / upload validator. This makes the **GRMP-F4
  round-trip smoke test** structural: a state object that fails to round-trip is
  caught at upload/harness time with the *same* engine that runs in production, so
  the two cannot drift.
- **Limits (checked guest-side, mapped to `GameFailureKind`):**

  | Check | Failure |
  |-------|---------|
  | serialized `stateJson` > 10 MB (`game-contracts.md` NFR-SIZE-001, FR-STATE-004) | `STATE_TOO_LARGE` |
  | any serialized effect payload > 10 MB (NFR-SIZE-002) | `MALFORMED_OUTPUT` |
  | result null / null state / unserializable / `ActionDecodeException` / any hook throw | `HANDLER_EXCEPTION` or `MALFORMED_OUTPUT` per backend-gdk §9 |

---

## 6. Session & instance model

### 6.1 One sandbox per session

The first input for a session with no live sandbox fetches the backend JAR (§7), takes a blank sandbox and sends it the JAR,
then calls `createSession` or `restoreSession` (§3.3). Cold starts of different rooms do not wait for each other. The set of
live `ContextKey`s is reported to Orchestration (FR-REG-002, §11).

### 6.2 Session & the `TurnBaseGame` instance (per session)

- **One instance per session** (owner decision). The bridge instantiates the entry class (no-arg constructor) when the session is
  created or restored; it goes away with the sandbox.
- **Per-session single-flight (FR-SESS-006).** The host serializes inputs for one
  session (never two concurrent invocations for the same session). **Different
  sessions run concurrently**. A caller waits for a busy session only for a limited time
  ([`game-sandbox.md`](game-sandbox.md) §6).

### 6.3 Eviction

A sandbox without a call for `turnbase.gamehost.context-idle-eviction` (5 minutes) is destroyed, and the room continues in a
new one from its record (FR-CTX-009, `game-sandbox.md` §6). Memory needs no eviction: every sandbox has a fixed
limit and the number of sandboxes is capped (FR-CTX-010).

---

## 7. Game code loading & guest classpath (FR-LOAD-*)

### 7.1 Fetch & cache

- Fetch the backend JAR from the **Artifact Store** — an interface with local-FS
  (dev), MinIO (local K8s), and S3 (prod) implementations (FR-LOAD-002, CON-007).
- Cache fetched JARs on the writable `tmpfs` mount (FR-LOAD-003); a cache hit skips
  the fetch. **LRU eviction by size limit** (FR-LOAD-004), but **never evict a JAR
  backing a live session**.

### 7.2 Entry class discovery (FR-LOAD-005)

The bridge receives the manifest `backend.entryPoint` FQCN as `createSession`'s
`entryPointFqcn` argument (§3.3) — Orchestration resolves it from the manifest and sends it
in `CreateSessionRequest.entry_point_fqcn`, the same read that materializes `parameters`
(§3.4, IMP-GATE-79). The bridge loads that FQCN via the guest classloader,
verifies it implements `TurnBaseGame`, and instantiates it. Missing class or wrong
type → the session fails with `GAME_FAILURE_KIND_CODE_LOAD_ERROR` (surfaced at
`CreateSession` as transport `FAILED_PRECONDITION`, per the protocol error model).

---

## 8. State representation & the shared Redis session record

**Canonical state is serialized JSON** (owner decision). The host holds it as bytes
in local memory (primary read/write path, `platform-architecture.md` FR-SESS-003 —
qualified because `user-accounts.md` defines an unrelated FR-SESS-003 about login
session displacement) and mirrors it to Redis
(FR-SESS-003a). Rich state objects exist **only transiently inside the guest**
during an invocation. This keeps the host fully game-agnostic and makes recovery,
eviction, and persistence portable.

### 8.1 The session record (co-owned contract)

One atomic record per session, the single source of truth for recovery and
idempotency (closes **GAME-B2**):

```jsonc
// Redis key: session:{sessionId}   (see §13 for the full key map)
{
  "contextKey":          { "gameId": "…", "gameVersion": "1.4.0" },
  "entryPointFqcn":      "…",     // set once at CreateSession; needed to reconstruct the guest
                                  // instance on recovery (§9.3) — never rewritten after
  "stateJson":           "…",     // opaque; the last successfully-applied state
  "lastAppliedSequence": 42,      // highest sequence *consumed* (CreateSession = 0)
  "lastOutcome":         "OK",    // "OK" | "FAILED" — the outcome at lastAppliedSequence
  "lastEffects":         [ … ],   // effects produced at lastAppliedSequence; [] when FAILED
  "lastFailure":         null,    // the GameFailure at lastAppliedSequence; null when OK
  "skippedSequences":    [ 40 ]   // below lastAppliedSequence and never applied; newest 64; absent when empty
}
```

- Written by the **Game Host** (it computes state + effects).
- Read by the **Game Host** on recovery, and by the **Orchestration Service** for
  the delivery watermark (§9.2) and terminal cleanup.
- **`entryPointFqcn` is written once, at `CreateSession`, and is not part of the per-invocation atomic
  update below** — it never changes for the life of the session, so it carries no torn-write risk.
  It exists solely so a Game Host recovering the session on a different instance (§9.3) can call
  `GameBridgeClient.restoreSession` without Orchestration having to resend it, which no RPC after
  `CreateSession` does (see §3.3).
- **`lastEffects` retention** enables idempotent replay of the *most recent*
  sequence. It is not a full history; `game_over` results and the game log are
  retained separately by Orchestration for join/reconnect replay (FR-DELIVER-003).
- **`lastOutcome` / `lastFailure` exist because a burned sequence must be replayable.**
  `../internal-grpc/orchestration-gamehost-protocol.md` advances `lastAppliedSequence` on a *failed*
  input — the sequence is consumed, and a redelivery must return the same failure rather than invoke a
  handler that has already run and thrown. Without a place to record the outcome, the replay branch
  (§9.1 step 1) would return `lastEffects` with `OK`, and those effects belong to the *previous*
  input. That is a silent wrong answer: the client is told an action succeeded and handed somebody
  else's effects. `lastAppliedSequence` is therefore the highest sequence **consumed**, not the
  highest successfully applied, and `lastOutcome` says which.
- **`skippedSequences` tells an overtaken input from a replay.** Both arrive with a sequence at or below
  `lastAppliedSequence`. Whenever the sequence jumps, the host notes the ones it jumped over, and refuses
  them later instead of answering `OK` for an input the game never saw. Most gaps are actions that got lost, so
  the list keeps only the newest 64.
- **Atomicity requirement.** `{stateJson, lastAppliedSequence, lastOutcome, lastEffects, lastFailure, skippedSequences}`
  MUST be written as **one atomic unit** (a Lua script or `MULTI/EXEC`). A torn write that
  advanced the sequence without the matching state is the exact bug GAME-B2 flags;
  the atomic record forbids it. The failure path writes the same unit — it is not a partial update. A
  torn write that advanced the sequence without recording the outcome produces exactly the GAME-B2
  class of bug on the failure path that the atomic record forbids on the success path.

### 8.2 Redis durability (OPS-4)

The MVP runs a **single Redis instance** with no HA (per the platform-operations
OQ-001 resolution). The **accepted loss window** is a single in-flight action at the
moment of a Redis-node loss; all committed state is durable to the last successful
write. This dependency is called out for the data-operations spec; the atomic-record
requirement above is what makes recovery correct *given* a surviving Redis.

---

## 9. Invocation, sequencing, idempotency & recovery

### 9.1 The three dispatch flows

**`CreateSession` (idempotent — closes the GAME-B2 create hole):**

```
1. If session:{id} already exists in Redis → return its lastEffects with OK
   (do NOT re-run onInit).                                   ← idempotent create
2. Else: start a sandbox (§6.1, §7);        bridge.createSession(...).
3. On OK: atomically write session record { contextKey, stateJson,
   lastAppliedSequence = 0, lastEffects = <onInit effects> }.
4. Return ProcessResult(sequence = 0, OK, effects).
```

Step 1's guard is only correct because **`session:{sessionId}` has exactly one writer, the Game Host**
(§13). Its presence means "onInit has already run and its effects are recorded", and nothing else may
create it. An Orchestration pre-write of the same key — plausible, since Orchestration allocates the
`sessionId` and writes every other key of the family — turns the idempotency guard into an
unconditional short-circuit: the first `CreateSession` returns an empty `lastEffects` with `OK`, the
handler never runs, and the game begins with no state and no opening effects. Flow 02 step 6 names the
keys Orchestration does write.

**`ProcessInput` (idempotent replay by `sequence`):**

```
0. If input.sequence is in record.skippedSequences → OUT_OF_RANGE. It was never applied and
   never will be under this sequence.
1. If input.sequence ≤ record.lastAppliedSequence → REPLAY:
     lastOutcome == OK     → return ProcessResult(sequence, OK, record.lastEffects)
     lastOutcome == FAILED → return ProcessResult(sequence, FAILED, record.lastFailure)
   Do NOT invoke the handler.                        ← at-most-once application
2. If session not in local memory → load record from Redis (recovery, §9.3);
   NOT_FOUND if no record exists at all (terminal).
3. Acquire the per-session single-flight lock (§6.2).
4. bridge.process*(sessionId, record.stateJson, …) under the handler timeout (§12).
5. On OK: atomically write { stateJson', lastAppliedSequence = input.sequence,
   lastOutcome = OK, lastEffects = effects', lastFailure = null };
   then return ProcessResult(sequence, OK, effects').
   Here and in step 6, sequences jumped over are added to skippedSequences.
6. On failure: atomically write { stateJson unchanged, lastAppliedSequence = input.sequence,
   lastOutcome = FAILED, lastEffects = [], lastFailure = failure }; then return
   ProcessResult(sequence, FAILED, failure). The sequence is burned — the game state is
   unchanged, but the input has been consumed and must not be re-invoked on redelivery.
```

The persist-then-return order (step 5) implements FR-FAIL-006: the host does not ACK
(`OK`) until the Redis write succeeds, so a delivered success always has durable
state behind it.

**`Resync` (read-only — the client catch-up path, FR-IN-006):**

```
1. If session not in local memory → load record from Redis (same recovery as above);
   NOT_FOUND if no record exists.
2. Acquire the per-session single-flight lock (§6.2) — so the view is composed
   against a fully-applied, non-torn state.
3. bridge.resync(sessionId, record.stateJson, viewerJson, role) under the watchdog.
4. Return ResyncResponse(view, as_of_sequence = record.lastAppliedSequence).
```

It writes **nothing**: no session record, no `lastAppliedSequence` advance, no
sequence allocation, no queue entry, no delivery-watermark change. It therefore
needs no idempotency machinery — a duplicate `Resync` is simply re-executed. A
failure fails only the attaching client (`RESYNC_FAILED` to that client) and does
**not** increment the per-session consecutive-failure counter (§9.4): a read cannot
corrupt a game. `as_of_sequence` is what makes client catch-up race-free — see the
[game-session WebSocket spec](../api-design/websocket.md#game-session-protocol).

**`TerminateSession`:** close the session's sandbox, drop
local-memory state, delete `session:{id}` from Redis (FR-SESS-005). Idempotent
(terminating an already-gone session is a no-op success) — this guarantee is
normative in the protocol contract, not merely an implementation property, because
the durable re-drive of [ADR-0010](../../decisions/0010-session-teardown-ordering.md)
retries terminations whose response was lost.

**Terminate does not acquire the single-flight lock.** It marks the session
terminated, deletes the Redis record and returns immediately (2s deadline); the guest
instance is disposed once any in-flight handler releases the lock, and that handler's
result is discarded.

**What the host remembers afterwards.** The host's per-session structures (the sandbox, the lock) are released at terminate, or when the in-flight handler releases the lock. The one thing kept is the set of terminated session ids, which rejects a late input and discards an in-flight result. It expires after **5 minutes** and holds at most **10,000** ids, oldest first (3 retries × 35 s dispatch deadline = 105 s is the longest a late input can arrive). Without that bound the set, and the instances nobody disposed, grew for the life of the process (load-test finding 16).

**Key cleanup.** `TerminateSession` deletes `session:{id}`. The Orchestration-owned
keys for that session — `routing:`, `seq:`, `delivered:`, `failcount:` — are
deleted by the caller as part of the same teardown routine. Historically only the
retry-limit path (§9.4) did this, which left the full key family behind on exactly the
path room closure uses; the reconciliation sweep
(`platform-operations.md` FR-JOB-007) collects any strays.

### 9.2 Sequence allocation & exactly-once delivery (Orchestration side)

- **Order (FR-ROUTE-001/002).** Actions wait in the session's lane, in the memory of the instance
  that owns the room, and run one at a time ([`game-sandbox.md`](game-sandbox.md) §6). The **next**
  is dispatched only after the prior result is received.
- **Allocation.** When an action's turn comes, the Orchestration Service assigns a **monotonic
  per-session `sequence`** via a Redis counter (`INCR seq:{sessionId}`) and dials the routed Game
  Host pod (from `routing:{sessionId}`). A `player_left` comes from its database outbox and takes its
  sequence from the same counter. It is not in the lane and may be drained by another instance, so it and an
  action can overtake each other. The host then answers `OUT_OF_RANGE` to the one that came late (§9.1), and
  that one is sent again under a new sequence.
- **Loss (FR-ROUTE-003).** An action is not stored, and is sent once unless the host answers `OUT_OF_RANGE`. A `player_left` stays in
  its outbox until the Game Host has answered.
- **Delivery watermark (exactly-once delivery).** Orchestration keeps
  `delivered:{sessionId}` = highest `sequence` delivered to clients. On receiving
  `ProcessResult(seq, OK, effects)`:
  - if `seq > delivered` → fan out effects (§10), then set `delivered = seq`;
  - if `seq ≤ delivered` → the result is a replay; **suppress delivery** (already
    sent). Combined with the Game Host's at-most-once *application*, this yields
    **exactly-once application + at-least-once delivery**, with final client-side
    dedup keyed by `sequence` in the WS layer (GAME-B1).

### 9.3 Crash recovery

**Game Host crash (FR-FAIL-002, NFR-REL-002 < 30 s):** the liveness lease (§11)
expires, nothing happens until a session next needs its host. The first input **or sync** whose routed host
is unreachable (or gone from the registry) makes Orchestration quarantine that host for the lease TTL,
select a new one, and rewrite `routing:{sessionId}` (`SessionRouting.moveOff`; lazy, `OQ-5`). Inputs and syncs run
in separate lanes, so both can find the host gone at once: the key is rewritten only while it still names the lost
host. A sync changes nothing and is asked again on the new host at once; the session continues there with its next
input. A sync has to do this too, because after a crash the clients resync first, and they send no input before
they have a state to act on. The
new host has no local state → loads `session:{id}` from Redis (§9.1 step 2), calls
`GameBridgeClient.restoreSession(sessionId, record.entryPointFqcn)` (§3.3) to recreate
the guest instance without re-running `onInit`, sets the state, and proceeds. Because
the instance is stateless and the record *is* the state, **no history replay is
needed**.

**The in-flight action** (being processed at crash) is not re-dispatched (FR-ROUTE-003); its player
gets `ACTION_REJECTED` with kind `UNAVAILABLE`. If the dead host had applied it (advanced
`lastAppliedSequence`, atomic §8.1) but died before returning, its result is in the state although its
effects were never delivered: players see it with the next input's effects or a resync. If it had not,
the player repeats the action. Applied twice is impossible either way.

*Reassignment is lazy, on the next input or sync, not at lease expiry: decided by measurement in §18 `OQ-5`.*

**Platform pod crash (the other direction).** When the Platform Monolith pod that owns
a room dies, the Game Host is unaffected: the session record is intact, and no guest
state is lost. The room is adopted by another pod under the ownership claim of
[ADR-0008](../../decisions/0008-room-ownership-lifecycle.md), and play continues from the stored
state. Actions that waited on the dead pod or were in flight are lost, by decision (FR-ROUTE-003):
clients reconnect, resync, and the player repeats the action if the state does not show it. A pending
`player_left` is in the database, and the adopting pod's sweep delivers it.

**Sandbox crash / out of memory (FR-FAIL-007, NFR-REL-001):** it affects only its own session. The
session's record remains in Redis and the next input continues it in a new sandbox. Surfaced as
`GAME_FAILURE_KIND_CONTEXT_CRASH`.

**Redis unavailable (FR-FAIL-006):** the host keeps serving from local memory but
**withholds `OK`** until the persist succeeds (retry with backoff). If Redis stays
down beyond a configurable window (default 60 s), affected sessions are failed
gracefully (§9.4). *Note:* the per-call gRPC deadline (game timeout + overhead) is
shorter than 60 s, so a sustained outage surfaces first as `DEADLINE_EXCEEDED`
failures; the 60 s window bounds how long the host keeps trying before it
abandons the sessions. (Interplay documented; not a correctness hole.)

### 9.4 Failure counting & permanent failure (FR-FAIL-001/003/005)

Orchestration keeps a **per-session consecutive-failure counter**, incremented on
any processing failure (transport `DEADLINE_EXCEEDED`/`RESOURCE_EXHAUSTED`, or
in-band `PROCESS_STATUS_FAILED`), **reset on any `OK`**. On the **3rd consecutive
failure** it calls `TerminateSession(RETRY_LIMIT)`, cleans up
`session:{id}`/counters, notifies the Room Service (room → Lobby), and
pushes a failure notification to all participants via the WS Gateway. `UNAVAILABLE`
(host down) triggers **reassignment** (§9.3) and counts **once per lost host**
(`hostlost:{sessionId}:{instanceId}`, §13): more calls that find the same host gone, or no
other host to move to, do not count. An outage is not a fault of the game, but a session that
takes down each host it is moved to still reaches the limit.

---

## 10. Effect delivery & fan-out (Orchestration → WebSocket Gateway)

On a deliverable `ProcessResult` (§9.2), Orchestration resolves each effect to a
recipient set and **direct-pushes** it to the WebSocket Gateway (FR-DELIVER-001,
CON-005 — no intermediate bus), **preserving list order** (FR-DELIVER-004,
FR-RESP-004):

| Effect | Recipients (FR-DELIVER-002) |
|--------|------------------------------|
| `broadcast` | all players **and** spectators |
| `send_to_player` | the one `playerId` (never spectators/others) |
| `send_to_team` | all players on `teamId` (never spectators/other teams) |
| `log` | platform-managed log entry; stored for the session and rendered outside the game iframe |
| `game_over` | all players and spectators; **terminal** |

- **Spectators** receive only `broadcast`, `player_joined`, `player_left`,
  `game_over` (FR-DELIVER-002).
- **Log retention (FR-DELIVER-003).** `log` entries are stored for the session so a
  mid-game joiner / reconnecting player can be shown the full log. The log is the
  **only** thing retained per session: there is no effect journal. A client's game
  view is reconstructed on attach by the read-only `Resync` path (§9.1), not by
  replaying past effects. Delivery of the retained log to an attaching client is the
  **game-session WebSocket spec**'s `GAME_SYNC`.
- **`onInit` may return `log` effects only.** Its effects are fanned out at sequence 0,
  when no client has subscribed yet, and there is no effect journal; a `log` entry is
  retained and replayed to every attaching client, any other kind would reach nobody.
  The GDK enforces this in the type (`InitResult` carries `List<LogEffect>`,
  `backend-gdk-api.md` §7), so the host never receives a client-facing effect from
  `init`. Initial state reaches clients through `Resync`
  (game-contracts.md FR-IN-006/FR-FE-001, review **I6**).
- **`game_over` handling.** After the game-over effect is delivered, Orchestration
  marks the session terminated, persists the `GameOutcome` to game history (see
  `game-history.md`), notifies the Room Service, then calls `TerminateSession` with
  `TERMINATION_REASON_GAME_OVER` to free Game Host state (FR-ORCH-003). Only the
  first `game_over` per session is honored (FR-EFF-007); no inputs are dispatched
  after it (FR-EFF-006).

  **The Room Service notification and the owed teardown commit together.** Game end
  is a *detach* — the room returns to Lobby (FR-LIFE-002) while the session is torn
  down — and it is the most frequent detach path there is. It therefore uses the same
  durable to-do as room closure ([ADR-0010](../../decisions/0010-session-teardown-ordering.md)):
  the room-state change and a teardown row are written in one transaction, and the
  `TerminateSession` call follows outside it. Without this, a crash between the
  notification and the terminate leaks the session — and its record stays in Redis
  until the TTL.

**Seam.** This spec addresses effects *to* the Gateway with a recipient set and a
`sequence`; the mapping onto STOMP topics/queues and the client envelope is the
game-session WebSocket spec's job (GAME-B1) — now written:
[`../api-design/websocket.md` § Game Session Protocol](../api-design/websocket.md#game-session-protocol).
It also fixes the fan-out locality this spec left implicit: **session affinity follows
room affinity** (ADR-0002), so the pod running a session's dispatcher is the pod
holding every participant's WebSocket, and fan-out is a local call.

---

## 11. Registration, health & drain (FR-REG-*)

The Game Host is the **client** of `GameHostRegistryService`:

- **`Register`** on startup — advertise the dialable pod address + `runtime_types`
  (`["jvm"]` for the MVP). Receives the heartbeat interval + lease TTL.
- **`Heartbeat`** (bidi stream) — periodic load signals (`active_sessions`,
  `active_contexts`, `memory_used_percent`) refresh the Redis liveness lease; the
  server may push `drain=true` for graceful scale-in, and a host that received `SIGTERM`
  announces `draining=true` on an immediate beat (`IMP-M18-13`): the registry stops
  selecting it while it serves its sessions for `drain-period`, then `Deregister`s.
  Lease expiry ⇒ instance
  considered failed within NFR-REL-002 (< 30 s) → recovery (§9.3).
- **`ReportContexts`** — full snapshot of live `ContextKey`s for warm-host selection
  (FR-ORCH-004).
- **`Deregister`** on graceful shutdown — stop routing new sessions here (FR-REG-004).
- **Health endpoint** — liveness/readiness for Kubernetes and the failure detector
  (FR-REG-003).

**Host selection (FR-ORCH-001/004).** The keys are in §13. To place a new session, any Orchestration
replica takes the members of `hosts` and keeps those that (1) have a live `hostlease:{instanceId}`,
(2) are not `draining`, and (3) list `jvm` in `runtimeTypes`, and (4) are below their per-host session
cap (FR-SCALE-005, `load-testing-phase-b.md` §5.1). Among them it prefers instances whose
`contexts:{instanceId}` contains `{gameId}:{gameVersion}` (warm); **if every warm candidate is at its cap, a
cold one is chosen**, so a new replica takes load while the warm one still has no room. **While fewer than `warm-hosts`
(default 2) hosts are warm for the game and a cold candidate is below its cap, the cold one is chosen** (`session 251`), which
spreads a game's first rooms over two hosts. Since rooms share nothing, a warm host saves only the download of the JAR; both
rules date from Espresso, where a cold start took 21 to 28 s, and are kept because they do no harm. Ties — and the
no-warm-host case — break on lowest `activeSessions`, then on
`instanceId` in lexical order, so the choice is deterministic for a given Redis state. No candidate
(every host at its cap included) is a transport-level `UNAVAILABLE` for the caller (session creation fails; nothing is written to
the room). The chosen `instanceId` is written to `routing:{sessionId}`; the dial address is always
re-read from `host:{instanceId}`, never copied into the routing key, so a host that re-registers at a
new address needs no routing rewrite. `Register` sets the `hosts` member, the `host:` hash and the
lease in that order and is idempotent for an `instanceId` already present; `Deregister` deletes the
lease first, then the `host:` hash, the `contexts:` set and the `hosts` member, so a concurrent
selection never sees a routable instance whose entry is half gone.

**Liveness timing.** `RegisterResponse` hands the Game Host `turnbase.orchestration.heartbeat-interval`
and `turnbase.orchestration.lease-ttl` (`../deployment/local-environment.md` §7.8); the lease TTL must
exceed the interval by at least a factor of two so a single delayed heartbeat does not fail a healthy
host, and stay under NFR-REL-002's 30 s detection bound.

**Healthy only once registered (IMP-M10-08).** Registration runs on a background thread so a monolith that is not up never blocks process start, which left a window where the host was ready but unknown to the registry and a first `START_GAME` found `NO_HOST_AVAILABLE`. A `registration` health contributor is `DOWN` until the first `Register` is acknowledged, then `UP` for good (a later re-register is not an outage), so `/actuator/health` — the Compose healthcheck — stays unhealthy until the orchestrator can route here.

For the single-instance MVP these are implemented but trivially satisfied
(host selection always resolves to the one instance); the machinery exists so
scale-out is a config change, not a redesign (ADR-0001).

---

## 12. Timeouts, failures & `GameFailureKind` mapping

A timeout, a crash or a broken reply ends that room's sandbox only ([`game-sandbox.md`](game-sandbox.md) §7). **Handler timeout
(FR-CTX-008):** `turnbase.gamehost.handler-timeout`, 5 s, aligned with the GDK contract; on expiry the sandbox is destroyed.

**Full mapping** (host detects → in-band `ProcessResult` unless noted):

| Condition | `GameFailureKind` / status |
|-----------|-----------------------------|
| Hook threw (incl. `ActionDecodeException`, `ParameterAccessException`) | `HANDLER_EXCEPTION` |
| No answer within the handler timeout, or too many slow rooms | `TIMEOUT` |
| Null/invalid result, bad effects, effect payload > 10 MB | `MALFORMED_OUTPUT` |
| Serialized state > 10 MB | `STATE_TOO_LARGE` |
| Out of memory, `System.exit`, or a forbidden system call | `CONTEXT_CRASH` |
| Entry class missing / not a `TurnBaseGame` | `CODE_LOAD_ERROR` (→ `FAILED_PRECONDITION` at create) |
| Host unreachable / crashed | transport `UNAVAILABLE` (reassign, §9.3) |
| Message over the size ceiling | transport `RESOURCE_EXHAUSTED` |
| Session unknown & no Redis record | transport `NOT_FOUND` (terminal) |

Game-level failures are **deterministic** (re-dispatch won't fix) but still counted
toward the retry limit (§9.4); transport failures are infrastructure signals handled
by reassignment. This is the two-tier model of the protocol doc, realized.

---

## 13. Redis data model

| Key | Type | Owner (writer) | Contents / TTL |
|-----|------|----------------|----------------|
| `session:{sessionId}` | hash/json | Game Host | the atomic session record (§8.1). Deleted on terminate. **TTL 24h, refreshed on every write.** |
| `routing:{sessionId}` | string | Orchestration | `instanceId` currently holding the session. Cleared on host failure. **TTL 24h, refreshed on every write.** |
| `gamekey:{sessionId}` | string | Orchestration | the session's `ContextKey`, formatted `{gameId}:{gameVersion}` like the members of `contexts:{instanceId}`. Written with `routing:` at session creation; it is what lets Orchestration re-run host selection (§11) to reassign the session when its host is `UNAVAILABLE` (FR-ORCH-005), because `routing:` holds only an `instanceId`. Deleted with the rest of the family. **TTL 24h, refreshed on every write.** |
| `roster:{sessionId}` | hash | Orchestration | the players the session **started** with, `userId → teamId`, written with `gamekey:` at session creation. The room's own participant rows lose a player who leaves, so the roster read at `game_over` for history and statistics (`flows/06` §B–C) must not come from them — a forfeit's outcome names the leaver. Deleted with the rest of the family. **TTL 24h, refreshed on every write.** |
| `seq:{sessionId}` | counter | Orchestration | monotonic `sequence` allocator (§9.2). **TTL 24h, refreshed on every write.** |
| `delivered:{sessionId}` | string | Orchestration | delivery watermark (§9.2). **TTL 24h, refreshed on every write.** |
| `failcount:{sessionId}` | counter | Orchestration | consecutive-failure counter (§9.4). **TTL 24h, refreshed on every write.** |
| `hostlost:{sessionId}:{instanceId}` | string + TTL | Orchestration | set when a call first finds the session's host gone, so that the loss counts once (§9.4). An `instanceId` is new at every boot. TTL 10 min, not refreshed. |
| `gamelog:{sessionId}` | list | Orchestration (effect fan-out) | the session's retained `log` effects, one JSON `{sequence, index, entry}` per element in `(sequence, index)` order (§10, FR-DELIVER-003) — what `GAME_SYNC.payload.log` replays. The only per-session effect data retained. Deleted with the rest of the family. **TTL 24h, refreshed on every write.** |
| `hosts` | set | Orchestration | `instanceId`s that have registered and not deregistered — the enumeration point for host selection (§11). No TTL; a member whose `host:{instanceId}` has expired is `SREM`ed when next read. |
| `host:{instanceId}` | hash | Orchestration (in `Register`, `Heartbeat`, `Deregister`) | the instance's registry entry: `address` (the dialable `RegisterRequest.address`, which every replica dials — `orchestration-gamehost-protocol.md` *Addressing the Game Host pods*), `runtimeTypes` (comma-separated), `activeSessions`, `activeContexts`, `memoryUsedPercent` (the latest heartbeat's load signals) and `draining` (`true`/`false`). **TTL 24h, refreshed on every write.** Liveness is *not* read from this key — that is `hostlease`. |
| `hostlease:{instanceId}` | string + TTL | Orchestration, on the Game Host's behalf (each `Register` and `Heartbeat` sets it) | liveness lease; the value is the `instanceId`, the TTL is `turnbase.orchestration.lease-ttl`; expiry ⇒ failed (§11). The Game Host never touches Redis's registry keys — it reaches them only through `GameHostRegistryService`. |
| `contexts:{instanceId}` | set | Orchestration, from `ReportContexts` (replaced atomically with each full snapshot) | live `ContextKey`s for warm selection (§11), one member per key, formatted `{gameId}:{gameVersion}`. **TTL 24h, refreshed on every write.** |
| `pod:{podId}:alive` | string + TTL | Platform Monolith pod (self) | pod liveness lease, TTL 10s renewed every 3s; gates room-ownership takeover ([ADR-0008](../../decisions/0008-room-ownership-lifecycle.md)). |
| `room:{roomId}:pod` | string | claim/release scripts only | owning pod for the room. No TTL — ownership is released explicitly or taken over under the liveness gate (ADR-0008). |
| `platform:sentinel` | string | Platform Monolith (at startup) | no TTL. Its absence while Redis is *reachable* proves the datastore was reset, letting reconciliation report one mass-loss event instead of N per-room warnings (`platform-operations.md` FR-JOB-008). |

**TTLs are a backstop, not the cleanup mechanism** — teardown deletes these keys
explicitly (§9.1). The 24h expiry exists so that any leak class, including one that
escapes the durable re-drive, cannot grow Redis without bound. It is deliberately far
longer than any real session, so a live game can never be collected by it.

All Orchestration state that must survive an instance is in Redis, keeping the service stateless & horizontally
scalable (FR-ORCH-006/007, CON-011). Session-record writes are atomic (§8.1);
delivery + watermark advance are performed as a guarded unit so a replay
cannot double-deliver.

---

## 14. Observability (FR-OBS-*)

- **Metrics (Game Host):** live sandboxes (FR-OBS-001, FR-OBS-002); memory and CPU per sandbox
  (FR-OBS-003, `game-sandbox.md` §8); action latency histogram (FR-OBS-004).
- **Metrics (Orchestration):** active sessions, queue depth (total + per-session),
  effect-delivery latency, Game Host instance count, session-failure count, Redis op
  latency (FR-OBS-009).
- **Events:** sandbox start and end with its reason (FR-OBS-005); session create/complete/fail with reason (FR-OBS-006);
  artifact cache hit/miss (with fetch latency)/eviction (FR-OBS-007, Should).
- **Correlation (FR-OBS-008):** `sessionId` on all session-scoped logs/metrics;
  `gameId`+`gameVersion` on game-scoped events; `instanceId`+`ContextKey` on
  control/context events. W3C trace context propagates via gRPC metadata (one span
  per dispatch), per the protocol doc.

---

## 15. Configuration surface (per-env — GRMP-F6)

All tunable via env/config, never hard-coded:

| Setting | Default |
|---------|---------|
| handler timeout | 5 s (§12) |
| idle eviction of a sandbox | 5 min |
| artifact cache size limit | configurable |
| gRPC message-size ceiling | ~16–32 MB (protocol doc) |
| Redis-unavailable session-fail window | 60 s |
| heartbeat interval / lease TTL | from `RegisterResponse` |
| retry limit | 3 (FR-FAIL-003) |
| Artifact Store backend + endpoint | local-FS (dev) |
| the sandbox: socket, start timeout, slow calls | `game-sandbox.md` §9 |

---

## 16. Testing strategy

- **Unit (host):** effect-envelope → proto exhaustive-switch mapping; idempotency
  (`CreateSession` replay, `sequence ≤ lastApplied` replay); session-record atomicity
  (torn-write rejection); failure→`GameFailureKind` mapping.
- **Unit (shared serialization):** the **round-trip smoke test** (GRMP-F4) run
  through the *same* engine used in production and in the harness.
- **Integration (dispatch):** `SessionDispatcherIT` runs a fixture game in the test's own JVM through the same bridge:
  end-to-end `CreateSession`→`ProcessInput`→`game_over`.
- **Integration (real gVisor):** a hostile game against the launcher image, `game-sandbox.md` §10.
- **Integration (recovery):** kill/drop a host mid-session and assert Redis-backed
  recovery with no double-apply (GAME-B2) and exactly-once delivery.
- **Coverage:** the execution path is critical (> 70 %, per CLAUDE.md).

---

## 17. Requirements traceability

| Requirement(s) | Realized by |
|----------------|-------------|
| FR-CTX-001…012, FR-SEC-001, FR-SEC-005 | `game-sandbox.md` |
| FR-SESS-001…006 | §6.2, §8, §9.1 |
| FR-LOAD-001…005 | §7 |
| FR-REG-001…004 | §11 |
| FR-ORCH-001…007 | §9.2/§9.3/§11, §13 |
| FR-ROUTE-001…005 | §9.2, §13 |
| FR-DELIVER-001…004 | §10 |
| FR-FAIL-001…007 | §9.3, §9.4, §12 |
| FR-SEC-002…004 | §4.1 |
| FR-OBS-001…009 | §14 |
| Idempotency / crash recovery (GAME-B2) | §8.1, §9.1, §9.3 |
| Effect delivery (GAME-B1, exec half) | §10 |
| Serialization round-trip (GRMP-F4) | §5, §16 |
| GDK Host injection / guest classpath (GAME-I1/I2) | §3, §7 |

---

## 18. Open questions

- The next four were about Espresso contexts shared by several rooms and closed with it on 2026-12-22 (`IMP-M22-07`): a room now
  has its own process with its own memory limit, so none of them can occur. ADR-0019 keeps what was measured.
- **OQ-1 — closed.** Memory per context.
- **OQ-2 — closed.** An interrupt that reaches other rooms.
- **OQ-3 — closed.** One instance for several sessions.
- **OQ-6 — closed.** The twelve contexts a JVM can create.
- **OQ-4 — live-object state cache.** JSON-as-canonical state deserializes per
  invocation. If a real game's state (de)serialization proves a hotspot within the
  30 s budget, add an opt-in live-guest-object cache keyed by session (still
  persisting JSON to Redis).
- **OQ-5 — eager or lazy reassignment after a Game Host dies. Resolved 2026-10-29 (`IMP-M18-12`): lazy.**
  §9.3 once read as *eager* (reassign at lease expiry); the code reassigned *lazily* on the first
  `ProcessInput` whose routed host is unreachable. Eager was implemented behind a switch and both modes
  ran one ten-scenario correctness suite (kill mid-move applied and not applied, idle kill with the next
  input after 1 s, the TTL and the reassignment, a pending timer, a zombie host, two kills in succession, a
  planned drain, concurrent inputs). Neither mode had a correctness failure of its own and both recovered
  well inside NFR-REL-002, so the tie rule chose lazy, the code that exists; eager's sweep and switch were
  removed. Evidence: [`docs/reviews/2026-10-29-m18-reassignment`](../../reviews/2026-10-29-m18-reassignment/INDEX.md).
  The suite found one defect common to both and fixed it: two kills within one lease TTL could re-select the
  first dead host, so the failed host is now quarantined for the lease TTL. Since `IMP-M22-14` a sync
  triggers the move as well, still lazily; until then a session whose players all resynced stayed on the dead host.
