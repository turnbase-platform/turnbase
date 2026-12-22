# Platform Architecture Requirements — Game Execution Infrastructure

This document defines the requirements for the game execution infrastructure: how user-submitted game code is isolated, executed, scaled, and managed. It covers the Game Host, Orchestration Service, container lifecycle, and operational concerns.

> **Note:** This document uses "Orchestration Service" as a logical component name. As clarified in `platform-operations.md`, the Orchestration Service is a domain within the Platform Monolith, not a separately deployed process. References here describe logical responsibilities and module boundaries, not deployment boundaries.

> **Current state (2026-12-22, [ADR-0023](../decisions/0023-every-game-in-its-own-gvisor-sandbox.md)).** Every
> game is untrusted, official ones included, and runs in a gVisor sandbox of its own, one per room. The
> requirements below say what that runtime must do. Two things are not true yet:
> - **The sandbox is not the default.** Until `IMP-M22-07`, a default installation runs games in Espresso inside
>   the Game Host's own JVM, one context per game version. That runtime does **not** meet FR-CTX-003, 004, 005 and
>   007, FR-SEC-001 and 005 or NFR-SEC-001 to 003 against a hostile game: on GraalVM CE, file system and network
>   access leak to the host and there is no heap cap per context
>   ([spike results](../reviews/2026-07-02-mvp-readiness/espresso-spike-results.md)). It is acceptable only
>   because the games it runs are the official ones.
> - **Uploads are closed**, for every language, until the sandbox has passed the hostile-game tests in the deployed
>   environment and somebody independent has reviewed it (`IMP-M22-08`).
>
> `FR-SCALE-*` stays deferred until after the MVP (ADR-0001, ADR-0003). "Context" in requirement titles and IDs
> is the older name for what is now a sandbox; the IDs are kept because other documents cite them.

## Related Documents

- `game-contracts.md` — communication protocol between platform and game BE/FE
- `game-development-experience.md` — GDK libraries, packaging, upload pipeline
- `game-rooms.md` — room lifecycle, team management, game start/end triggers
- `reconnection-flow.md` — disconnect detection, grace period, re-entry
- `../decisions/INDEX.md` — ADR-0023 (every game untrusted, one gVisor sandbox per room), and the decisions it replaces: ADR-0001 §3, ADR-0005, ADR-0006 §1–4

## Related API Specifications

- [websocket.md](../specs/api-design/websocket.md) — STOMP-over-WebSocket: topics, authentication, message envelope for game and lobby events. Its **Game Session Protocol** section is the client-facing realization of FR-DELIVER-001…006: which destination each effect type is delivered on, the game event catalogue, `resync`-based client catch-up, and action-send authorization.
- [internal-grpc/](../specs/internal-grpc/INDEX.md) — Orchestration Service ↔ Game Host gRPC contract: `gamehost.proto`, topology decision, dispatch/registry services, error model
- [game-host/](../specs/game-host/INDEX.md) — Game Host & execution internals: the server-side realization of the FR-CTX/FR-SESS/FR-LOAD/FR-ORCH/FR-ROUTE/FR-DELIVER/FR-FAIL requirements — session/state model, crash recovery, effect delivery, and both runtimes: the gVisor sandbox (`game-sandbox.md`) and Espresso, still the default (`game-host-internals.md`)

---

## Stakeholders

| Role | Description |
|------|-------------|
| Orchestration Service | Platform microservice that manages game sessions: queues actions, routes inputs to Game Hosts, delivers effects to player clients, manages session lifecycle |
| Game Host | Platform-internal application that obtains a sandbox for each room, sends it the game code and the inputs, checks every reply, and holds game state in local memory with persistence to Redis. It runs no game code itself (with Espresso, still the default, it does) |
| Sandbox launcher | Separate container that creates and destroys gVisor sandboxes on the Game Host's request. No network, no credentials; the only component with the privileges to create one |
| Room Service | Platform microservice managing room lifecycle; signals game start/end to the Orchestration Service |
| WebSocket Gateway | Platform component maintaining persistent connections to player clients; receives effect deliveries from the Orchestration Service |
| Artifact Store | Storage service holding game bundles (JARs, frontend assets); Game Hosts fetch game code from here on demand |
| Redis | In-memory data store used for game state persistence, action queue durability, and session routing metadata. Enables crash recovery and stateless scaling of the Orchestration Service |
| Operations / SRE | Monitors container health, resource usage, scaling events, game failures |

---

## Definitions

| Term | Meaning |
|------|---------|
| **Sandbox** | One gVisor sandbox holding one Java 21 process that runs one game for one room. It has its own memory, limits and process space, no network and no writable disk. Never reused for another room. |
| **Truffle Context** | The Espresso equivalent, still the default until `IMP-M22-07`: a guest environment inside the Game Host's JVM, one per (game title, version) pair and shared by its sessions. |
| **Game Host Container** | The container running the Game Host application. It holds no privileges beyond access to the launcher's socket. |
| **Session** | One active game instance, identified by a unique session ID (UUID). A session has one sandbox at a time; if that sandbox is lost, the session continues in a new one from its stored state. |
| **Context Key** | The combination of game ID and game version. It selects the game code to load; under Espresso it also identifies the shared context. |
| **Artifact Store** | A storage backend holding game bundles. Abstracted behind an interface to support local filesystem (development), MinIO (local Kubernetes), and S3 (production). |
| **Action Queue** | The actions of one session that wait for their turn, in arrival order. Held in the memory of the platform instance that owns the room, and bounded. Not durable: see FR-ROUTE-003. |

---

## Functional Requirements

### Game Host — Truffle Context Management

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-CTX-001 | One sandbox per room | A game must run in a sandbox that serves one room and no other. The sandbox is destroyed when the room ends and is never reused, so rooms of the same game version share neither memory nor static state. | Must |
| FR-CTX-002 | Sandbox creation on demand | When the Game Host receives an input for a session without a live sandbox, it must obtain one, load the game code into it and, for a session already under way, restore it from its stored state before processing the input. | Must |
| FR-CTX-003 | Isolation — memory | A sandbox must have its own memory. Code in one sandbox must not be able to read or write memory of another sandbox, of the Game Host or of the launcher. | Must |
| FR-CTX-004 | Isolation — no filesystem | Game code must not be able to reach any file of the host or of another container, nor write anywhere. It may see only the read-only root file system of its sandbox, which contains the Java runtime and the game bridge and nothing secret. | Must |
| FR-CTX-005 | Isolation — no network | A sandbox must have no network. Game code cannot open sockets, make HTTP requests, or communicate with any external system. Its one connection is the pipe to the Game Host. | Must |
| FR-CTX-006 | Isolation — no effect of an exit | Game code that terminates its process (`System.exit()` or equivalent), or crashes it, must end only its own sandbox. It must not be able to start another process. | Must |
| FR-CTX-007 | Resource limits — memory | A sandbox must have a hard memory limit enforced from outside it. Exceeding it ends that sandbox and affects no other room. | Must |
| FR-CTX-008 | Resource limits — CPU | A sandbox must have a hard CPU share and a hard thread limit, and each invocation a configurable wall-clock limit (default: 5 seconds, consistent with `game-contracts.md` NFR-REL-002). A call that exceeds the limit fails and its sandbox is destroyed. The number of calls that may be slow at the same time must be bounded, so that slow rooms cannot delay the others. | Must |
| FR-CTX-009 | Idle eviction | A sandbox whose room has had no input for a configurable time (default: 5 minutes) is destroyed. The session is not ended by this: its next input restores it in a new sandbox (FR-CTX-002). | Should |
| FR-CTX-010 | Bounded number of sandboxes | The number of live sandboxes must be capped by configuration, so that their memory limits cannot add up to more than the machine has. At the cap a new game is refused; a running one is never evicted to make room. | Must |
| FR-CTX-011 | Standard Java for `jvm` games | A game declaring the `jvm` runtime type must run as a standard JAR on an ordinary Java 21 runtime inside its sandbox. Game backend code must not use Java 22+ APIs. (Until `IMP-M22-07` the default runtime is GraalVM Espresso, also a Java 21 guest.) | Must |
| FR-CTX-012 | Polyglot extensibility | The architecture must allow other languages for future game backends, by putting another runtime inside the sandbox. Adding one requires no changes to the Orchestration Service or the game contracts, and no different level of trust. | Should |

### Game Host — Session Management

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-SESS-001 | Multi-session multiplexing | The Game Host must manage multiple concurrent sessions, each in its own sandbox (FR-CTX-001). Each session is identified by a unique session ID. | Must |
| FR-SESS-002 | Session-to-game binding | The Game Host maintains a mapping of session ID to context key (game ID and version), which selects the code a session's sandbox loads. | Must |
| FR-SESS-003 | Session state — local memory | The Game Host holds the game state for each active session in local memory. State is provided to the game code on each handler invocation and updated with the returned value. Local memory is the primary read/write path for performance. | Must |
| FR-SESS-003a | Session state — Redis persistence | After each successful handler invocation, the Game Host must persist the updated game state to Redis, keyed by session ID. This ensures state survives container crashes. | Must |
| FR-SESS-003b | Session state — recovery | When a Game Host receives an input for a session it does not have in local memory (e.g., after a crash and reassignment), it must load the state from Redis before invoking the game handler. | Must |
| FR-SESS-004 | Session creation | When the Orchestration Service sends an `init` input for a new session, the Game Host creates the session, invokes the game's `onInit` handler (with empty state), stores the returned initial state in local memory and persists it to Redis, and returns the effects. | Must |
| FR-SESS-005 | Session termination | When the Game Host processes a `game_over` effect or receives a termination signal from the Orchestration Service, it removes the session's state from local memory and from Redis. Its sandbox is destroyed at once, also in the middle of a call (FR-CTX-001). | Must |
| FR-SESS-006 | Sequential action processing | The Game Host must process inputs for a given session sequentially. It must not invoke a handler for a session while a previous invocation for the same session is in progress. Inputs for different sessions may be processed concurrently. | Must |

### Game Host — Game Code Loading

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-LOAD-001 | Fetch from artifact store | When a game version is first needed, the Game Host must fetch the game's backend artifact (JAR for JVM) from the Artifact Store. | Must |
| FR-LOAD-002 | Artifact store abstraction | The Artifact Store interface must be abstracted to support multiple backends: local filesystem (development), S3-compatible storage (MinIO for local Kubernetes, S3 for production). | Must |
| FR-LOAD-003 | Local artifact cache | The Game Host must cache fetched artifacts on the container's local filesystem. Later starts of the same game version use the cached artifact without re-fetching. | Must |
| FR-LOAD-004 | Cache size limit | The artifact cache has a configurable maximum size. When the limit is reached, the least recently used artifacts (those no active session uses) are evicted. An artifact must not be evicted while an active session uses it. | Must |
| FR-LOAD-005 | Entry class discovery | The Game Host must load the game's entry class as declared in the game manifest (`entryClass` field) and verify it implements the `TurnBaseGame` interface. If the class is not found or does not implement the interface, the session creation fails with an error. | Must |

### Game Host — Registration and Health

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-REG-001 | Service registration | On startup, the Game Host must register itself with the Orchestration Service, advertising its availability and the runtime types it supports. | Must |
| FR-REG-002 | Context reporting | The Game Host must report to the Orchestration Service which game versions it currently serves (context keys). This enables the Orchestration Service to route sessions to the correct Game Host instance. | Must |
| FR-REG-003 | Health checks | The Game Host must expose a health check endpoint. The Orchestration Service uses this to detect unresponsive or crashed Game Host instances. | Must |
| FR-REG-004 | Deregistration on shutdown | On graceful shutdown, the Game Host must deregister from the Orchestration Service so sessions are not routed to a stopping instance. | Should |

### Orchestration Service — Session Lifecycle

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-ORCH-001 | Session creation | When the Room Service signals a game start, the Orchestration Service must create a session record, select a Game Host instance (one that has or can load the required game version context), and send the `init` input. | Must |
| FR-ORCH-002 | Session routing | The Orchestration Service must maintain a mapping of session ID to Game Host instance, stored in Redis. All inputs for a session are routed to the same Game Host for the lifetime of the session. Any Orchestration Service replica can read this mapping and route accordingly. | Must |
| FR-ORCH-003 | Session termination | When the Game Host returns a `game_over` effect or a session fails, the Orchestration Service must mark the session as terminated, notify the Room Service (to transition the room to Lobby state), and deliver final effects to player clients. | Must |
| FR-ORCH-004 | Game Host selection | When creating a session, the Orchestration Service must prefer a Game Host instance that already serves the required game version. If no such instance exists, any available instance is selected. (The preference pays off under Espresso, which starts slowly without a loaded context. A blank sandbox fits any game.) | Must |
| FR-ORCH-005 | Game Host failure detection | If a Game Host instance becomes unreachable (health check failure, timeout, crash), the Orchestration Service must reassign affected sessions to another available Game Host instance. The new Game Host loads state from Redis and resumes processing. | Must |
| FR-ORCH-006 | Orchestration Service statelessness | The Orchestration Service must be stateless — all session metadata, routing tables, and action queues are stored in Redis. Any Orchestration Service replica can handle any request. | Must |
| FR-ORCH-007 | Orchestration Service horizontal scaling | Multiple Orchestration Service replicas may run concurrently behind a load balancer. No session affinity is required at the Orchestration Service level. | Must |

### Orchestration Service — Action Routing

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-ROUTE-001 | Action queuing | The Orchestration Service must keep the pending actions of each session in arrival order, on the platform instance that owns the room. How many may wait is bounded per session; an action beyond the bound is refused with an error and may be sent again. The queue need not survive a restart. *(Changed 2026-12-22 by the owner: it previously had to be backed by Redis and survive restarts, which was never built.)* | Must |
| FR-ROUTE-002 | Sequential dispatch | The Orchestration Service must dispatch actions to the Game Host one at a time per session. The next action is dispatched only after the Game Host confirms processing of the previous action (by returning a response). | Must |
| FR-ROUTE-003 | Action loss | An action is sent to the Game Host at most once. If the platform instance dies, the actions waiting or being processed there may be lost. If the Game Host fails while processing one, the acting player is told, and whether that action was applied is visible in the state. Game state must not be lost in either case (FR-FAIL-004), and a player can repeat a lost action. `player_left` is not covered by this: it must reach the game, so it is stored in the database until the Game Host has answered. *(Changed 2026-12-22 by the owner: actions were previously required to be durable and re-dispatched. The state is what matters.)* | Must |
| FR-ROUTE-004 | Platform input routing | Platform-generated inputs (`player_joined`, `player_left`) take their sequence from the same per-session counter as player actions, and the game receives all inputs of a session in one total order. | Must |
| FR-ROUTE-005 | gRPC transport | Communication between the Orchestration Service and Game Host uses gRPC. | Must |

### Orchestration Service — Effect Delivery

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-DELIVER-001 | Direct WebSocket push | When the Game Host returns effects, the Orchestration Service must deliver them to player clients by pushing directly to the WebSocket Gateway. | Must |
| FR-DELIVER-002 | Effect routing rules | The Orchestration Service must enforce effect routing as defined in `game-contracts.md`: `broadcast` to all players and spectators, `send_to_player` to a single player, `send_to_team` to all players on a team. Spectators receive only `broadcast`, `player_joined`, `player_left`, and `game_over` events. | Must |
| FR-DELIVER-003 | Game log storage | The Orchestration Service must store `log` effect entries for the duration of the game session, enabling players who join mid-game or reconnect to view the full log. | Should |
| FR-DELIVER-004 | Effect ordering preservation | Effects must be delivered to player clients in the order they were returned by the Game Host, as guaranteed by `game-contracts.md` FR-RESP-004. | Must |
| FR-DELIVER-005 | Client catch-up on attach | When a client attaches to a session (game start, reconnection, or mid-game join), the Orchestration Service must serve it a `resync` (`game-contracts.md` FR-IN-006) and deliver the resulting per-viewer view, the session's init context, and the retained game log to that client alone. The platform retains **no effect journal**: past effects are never replayed. Effects returned from `init` are not delivery-guaranteed, since no client is subscribed at session creation. | Must |
| FR-DELIVER-006 | Session affinity | A session's dispatcher and effect fan-out run on the Platform Monolith pod that owns the session's room (ADR-0002), so every participant's WebSocket is local to the producing pod. Dispatcher ownership **follows room ownership**: when a room is claimed by another pod ([ADR-0008](../decisions/0008-room-ownership-lifecycle.md)), that pod re-establishes the dispatcher and resumes from the session's persisted queue. While a room is unowned, nothing dispatches its queue — acceptable, because no client is attached to observe the pause. | Must |

### Container Security

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-SEC-001 | gVisor sandbox | Game code must run inside a gVisor sandbox, which answers its system calls in a user-space kernel instead of passing them to the host's. The Game Host itself runs no game code and does not need gVisor. **Met by the sandbox runtime, not by Espresso, which is the default until `IMP-M22-07`.** | Must |
| FR-SEC-002 | No outbound network | Game Host containers must have no outbound network access except to: the Orchestration Service (gRPC), the Artifact Store (artifact fetching), Redis (state persistence), and the Kubernetes health check endpoint. All other network traffic must be blocked. | Must |
| FR-SEC-003 | Read-only filesystem | The Game Host container's filesystem must be read-only, except for a designated temporary directory used for the artifact cache. | Must |
| FR-SEC-004 | Non-root execution | The Game Host process must run as a non-root user inside the container. | Must |
| FR-SEC-005 | More than one layer | A fault in gVisor alone must not give a game the platform. Around it stand: a system-call filter and hard limits on the sandbox; a launcher container without network or credentials; a Game Host that treats every reply as hostile; and, in a cloud deployment, machines that hold neither the database nor the platform (`IMP-M22-05`). | Must |

### Container Lifecycle and Scaling

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-SCALE-001 | Minimum instance count | The platform must maintain at least one Game Host container instance at all times for the primary runtime type (JVM). | Must |
| FR-SCALE-002 | Scale-to-zero — future | The platform should support scaling to zero Game Host instances when no sessions are active. This is deferred to a future release; the minimum instance count of one applies initially. | Could |
| FR-SCALE-003 | Horizontal scale-out | When a Game Host container's resource usage (memory or active session count) exceeds a configurable threshold, the platform must spin up an additional Game Host container for the same runtime type. | Must |
| FR-SCALE-004 | Scale-out threshold — memory | The memory-based scale-out threshold is a configurable percentage of the container's memory limit (e.g., 80%). | Must |
| FR-SCALE-005 | Scale-out threshold — sessions | The session-count-based scale-out threshold is a configurable maximum number of active sessions per container. | Must |
| FR-SCALE-006 | Scale-in | When a Game Host container's resource usage drops below a configurable threshold and another instance can absorb its remaining sessions, the platform may drain and terminate the container. New sessions are not routed to a draining container; sessions still on it when its drain period ends are reassigned to another host (ADR-0020; `load-testing-phase-b.md` §5.3), because a session can outlive any grace period and an idle game is never "complete". | Should |
| FR-SCALE-007 | Cold start budget | A new Game Host container must be ready to process its first input within 5 seconds of the spin-up trigger. This includes container start and Game Host application readiness. **Deferred** with the rest of `FR-SCALE-*` (ADR-0001). The start of a *game* on a running host is NFR-PERF-001. | Post-MVP |

### Failure Handling

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-FAIL-001 | Action processing failure | If the game code fails to process an action (exception, timeout, malformed output), the Game Host reports the failure to the Orchestration Service in-band. The Orchestration Service **drops that input**, notifies the acting player that their action was rejected, and counts the failure toward FR-FAIL-003's limit. A single failure does **not** terminate the session. The input is not re-dispatched: a game fault is deterministic, so replaying it reproduces it. *(This requirement previously terminated the session on the first failure, contradicting FR-FAIL-003's "after 3 consecutive failures" and making one malformed action from one player fatal to everyone's game.)* | Must |
| FR-FAIL-002 | Container crash recovery | If a Game Host container crashes, the Orchestration Service detects the failure via health checks and reassigns affected sessions to another Game Host instance (or the same instance after restart) with exponential backoff. The new Game Host loads game state from Redis and resumes processing with the next input. The action that was being processed is not re-dispatched (FR-ROUTE-003). | Must |
| FR-FAIL-003 | Retry limit | After 3 consecutive failures for the same session (across container restarts or reassignments), the Orchestration Service permanently fails the session and notifies all participants. | Must |
| FR-FAIL-004 | State durability | Game state is persisted to Redis after each successful handler invocation. When a Game Host container crashes, state in local memory is lost but the last persisted state in Redis is available for recovery. At most the action being processed at the time of the crash is lost (FR-ROUTE-003). | Must |
| FR-FAIL-005 | Graceful session termination | When a session is permanently failed (after retry limit), the Orchestration Service must clean up the session's state from Redis, notify the Room Service (to transition the room to Lobby state), and deliver a failure notification to all player clients via the WebSocket Gateway. | Must |
| FR-FAIL-006 | Redis failure handling | If Redis becomes unavailable, the Game Host must continue processing actions using local memory state but must not acknowledge action completion to the Orchestration Service until Redis persistence succeeds. If Redis is unavailable for a configurable duration (default: 60 seconds), affected sessions are failed gracefully. **This requirement covers unavailability only.** Redis *data loss* — reachable, but state gone — is a different condition with a different response, handled by reconciliation (`platform-operations.md` FR-JOB-007/008). The distinction is load-bearing: an errored or timed-out command is evidence of unavailability and must never be read as evidence of absence, or a transient outage would be repaired as though every session had been lost. | Must |
| FR-FAIL-007 | Sandbox crash isolation | If a sandbox ends unexpectedly (out of memory, a crash, a forbidden system call), only its own room is affected. The session's state remains in Redis and its next input continues from it in a new sandbox. (Under Espresso the unit is a context, so every room of that game version is affected.) | Must |

### Observability

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-OBS-001 | Metrics — sandbox count | The Game Host must expose the number of live sandboxes (under Espresso: of active Truffle contexts) as a metric. | Must |
| FR-OBS-002 | Metrics — session count | The Game Host must expose the total active session count and the session count per game version as metrics. | Must |
| FR-OBS-003 | Metrics — memory per game | Memory use per sandbox must be available as a metric, taken from outside the sandbox. (Not implemented; `IMP-M22-06`.) | Should |
| FR-OBS-004 | Metrics — action latency | The Game Host must expose action processing latency (time from input received to response returned) as a histogram metric. | Must |
| FR-OBS-005 | Events — sandbox lifecycle | The end of every sandbox must be recorded with its reason by something outside it: room ended, idle, timeout, limit exceeded, forbidden system call, malformed reply, crash. An end that suggests an attack must raise an alert. | Must |
| FR-OBS-006 | Events — session lifecycle | The Game Host must emit structured log events for session creation, session completion, and session failure (with failure reason). | Must |
| FR-OBS-007 | Events — artifact loading | The Game Host must emit structured log events for artifact cache hits, cache misses (with fetch latency), and cache evictions. | Should |
| FR-OBS-008 | Correlation IDs | All log events and metrics related to a session must include the session ID as a correlation ID. All events related to a game must include the game ID and version. | Must |
| FR-OBS-009 | Orchestration Service metrics | The Orchestration Service must expose: active session count, action queue depth (total and per-session), effect delivery latency, Game Host instance count, session failure count, and Redis operation latency. | Must |

---

## Non-Functional Requirements

| ID | Category | Description | Target | Priority |
|----|----------|-------------|--------|----------|
| NFR-PERF-001 | Performance | Starting a game on a running Game Host, from the request for a sandbox to the first state, excluding artifact fetch (ADR-0023; measured there on one development machine, to be repeated by `IMP-M22-05`) | < 500 ms from the pool, < 2 s cold; never more than 10 s | Must |
| NFR-PERF-002 | Performance | Artifact fetch from store on cache miss | < 5s p95 for 256 MB bundle | Should |
| NFR-PERF-003 | Performance | Action routing overhead (Orchestration Service queue to Game Host invocation, excluding game processing) | < 50ms p95 | Should |
| NFR-PERF-004 | Performance | Effect delivery overhead (Game Host response to WebSocket Gateway push) | < 50ms p95 | Should |
| NFR-SEC-001 | Security | Game code must not be able to access memory, state, or data belonging to other games or sessions | Complete isolation | Must |
| NFR-SEC-002 | Security | Game code must not be able to access the host filesystem, network, or any platform-internal services; it can only answer the calls the Game Host makes to it (see *Current state* above for the Espresso default) | Zero capability by default | Must |
| NFR-SEC-003 | Security | A vulnerability in game code must not compromise the Game Host process, the launcher or the machine under them (FR-SEC-005) | Defense in depth | Must |
| NFR-SCALE-001 | Scalability | The platform must support at least 500 concurrent game sessions across all Game Host containers | 500 sessions | Must |
| NFR-SCALE-002 | Scalability | The platform must support at least 200 distinct game titles with active sessions concurrently | 200 game titles | Should |
| NFR-REL-001 | Reliability | A crash of one game must not affect other rooms on the same Game Host | Blast radius: one room (one game version under Espresso) | Must |
| NFR-REL-002 | Reliability | Game Host container crashes must be detected and affected sessions failed within a bounded time | < 30s detection | Must |
| NFR-AVAIL-001 | Availability | At least one Game Host container must be available at all times for the primary runtime type | 99% uptime (`platform-operations.md` NFR-AVAIL-001; OQ-004) | Should |

---

## Constraints

| ID | Description |
|----|-------------|
| CON-001 | Games run in gVisor sandboxes (`runsc`, `systrap` platform, x86-64), created by a launcher outside the Game Host (ADR-0023). Until `IMP-M22-07` the default is GraalVM Community Edition with Truffle and Espresso inside the Game Host, which **executes** untrusted Java but does not **isolate** it (ADR-0005). |
| CON-002 | JVM game code targets Java 21. In a sandbox it runs on an ordinary Java 21 runtime; under Espresso, on a Java 21 guest. |
| CON-003 | gVisor sandboxes game processes, one per room; it is not the runtime of the Game Host's own container. |
| CON-004 | Orchestration Service ↔ Game Host communication uses gRPC. |
| CON-005 | Effect delivery from Orchestration Service to WebSocket Gateway uses direct push (no intermediate message bus). |
| CON-006 | Game state is held in the Game Host's local memory (primary) and persisted to Redis (durability). The Orchestration Service does not store or transmit game state. |
| CON-007 | Artifact storage is abstracted behind an interface supporting local filesystem, MinIO (S3-compatible), and AWS S3. |
| CON-008 | Infrastructure runs on Kubernetes. Development uses Docker Desktop Kubernetes or equivalent local cluster. Production targets cloud Kubernetes. |
| CON-009 | All services are designed with cloud-native architecture in mind, but initial development and testing is fully local. |
| CON-010 | The Game Host and the Platform Monolith run on Java 21 with Spring Boot 4.1+ (ADR-0016). The Game Host uses GraalVM CE for JDK 21 as long as Espresso is in it; the sandbox runtime needs no GraalVM. |
| CON-011 | Redis is used for game state persistence, action queue durability, and session routing metadata. All Orchestration Service state is stored in Redis, making the service stateless and horizontally scalable. |

---

## Out of Scope

- Game contracts protocol (defined in `game-contracts.md`)
- GDK libraries, packaging, and developer tooling (defined in `game-development-experience.md`)
- Room lifecycle management and lobby mechanics (defined in `game-rooms.md`)
- WebSocket Gateway implementation (existing platform infrastructure)
- Kubernetes cluster provisioning, CI/CD pipelines, and infrastructure-as-code
- Network topology, service mesh, and ingress configuration
- Scale-to-zero for Game Host containers (future release)
- Automated game delisting based on failure metrics (future release)
- AI/bot player execution environment (future specification)

---

## Open Questions

- **OQ-001** — **Superseded** (ADR-0023): asked what an Espresso context costs in memory. A sandbox is capped at 384 MB; two idle ones and the launcher measured 114 MB together. What a full machine holds is measured by `IMP-M22-05`.
- **OQ-002** — **Resolved** (ADR-0023): asked whether Espresso is mature enough and isolates well enough. The spike of ADR-0005 ([results](../reviews/2026-07-02-mvp-readiness/espresso-spike-results.md)) found that on GraalVM CE it does not isolate: no FR-CTX-004, 005 or 007. The fallback named here from the start, a standard JVM in a process of its own, is what ADR-0023 adopts, inside gVisor.
- **OQ-003 — Resolved 2026-10-24 (ADR-0020): drain, then migrate.** The host is marked draining, receives no new sessions and keeps serving its own for a bounded drain period; sessions left at the end are reassigned by routing-entry change (`game-host-internals.md` §9.3, `OQ-5`). Original question — Scale-in session draining: the exact mechanism for draining sessions from a container being scaled in needs further design. With Redis-backed state, sessions can be migrated by reassigning the routing entry — the new Game Host loads state from Redis. The question is whether to wait for natural session completion or actively migrate.
- **OQ-004** — **Resolved** (owner, 2026-10-24): `NFR-AVAIL-001` is 99%, as `platform-operations.md` sets it; the row above, which said 99.9%, now says 99%. See `platform-operations.md` *Open Questions* `OQ-004`. Found by `IMP-M15-02` (2026-10-18).
