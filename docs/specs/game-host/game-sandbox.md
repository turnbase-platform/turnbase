# The Game Sandbox

How a game that may be hostile is run: one gVisor sandbox per room, created by a launcher outside the Game Host.
Decided by [ADR-0023](../../decisions/0023-every-game-in-its-own-gvisor-sandbox.md), which also holds the
measurements and, under *What this does not prove*, the limits of the evidence.

This is the only way a game runs. What happens around it (sessions, the Redis record, sequencing, delivery, registration) is in
[`game-host-internals.md`](game-host-internals.md).

- **Requirements:** `platform-architecture.md` FR-CTX-001 to FR-CTX-012, FR-SEC-001, FR-SEC-005, FR-FAIL-007,
  NFR-SEC-001 to NFR-SEC-003
- **Code:** `turnbase-game-host`, packages `launcher`, `sandbox`, `wire`, `runtime` and `bridge`, and the image in `sandbox/`

---

## 1. Rules

1. No game is trusted, official ones included. There is one path and no exception list.
2. A sandbox serves one room, once. It is never returned to the pool.
3. Everything a sandbox writes is treated as written by an attacker.
4. The Game Host can ask for one more blank sandbox and for nothing else.
5. If a sandbox cannot be made as specified, no game starts. There is no other way to run one.

---

## 2. Parts

```
 Game Host container                       Launcher container (no network, no credentials)
┌──────────────────────────┐              ┌──────────────────────────────────────────────┐
│ dispatcher, sessions     │  Unix socket │ SandboxLauncher                              │
│ SandboxGameRuntime       │  one         │  pool of booted, blank sandboxes             │
│  └ GameSandbox per room ─┼──connection──┼─► ┌─ gVisor sandbox ───────────────────────┐ │
│ checks every reply       │  per sandbox │   │ Java 21 process: SandboxMain + the game │ │
│ no extra privileges      │              │   │ no network, read-only root, hard limits │ │
└──────────────────────────┘              │   └─────────────────────────────────────────┘ │
                                          └──────────────────────────────────────────────┘
```

| Part | Does | Trusted |
|---|---|---|
| `SandboxGameRuntime`, `GameSandbox` | Keep one sandbox per session, send calls, enforce deadlines, read replies | Yes |
| `SandboxLauncher` | Accepts a connection, joins it to one sandbox, destroys the sandbox when the connection ends. It copies bytes and never interprets them. Tells the Game Host what each sandbox uses and how it died (§8) | Yes, and privileged |
| `SandboxMain` | The process inside: loads the game, answers calls | **No.** The game shares its JVM, so nothing in it is a security control |

The connection is the sandbox's lifetime. Closing it destroys the sandbox, and a sandbox that dies closes it. If the
Game Host dies, its connections close and its sandboxes go with it.

---

## 3. What a sandbox is given

The whole specification is `sandbox/sandbox.json`, an OCI runtime specification. It is the same for every sandbox except
for an id.

| Property | Value |
|---|---|
| Kernel | gVisor (`runsc`, `systrap` platform), pinned by content hash; x86-64 only |
| Identity | uid and gid 65534, no capabilities, `noNewPrivileges` |
| Network | None. No host Unix sockets or FIFOs either |
| Files | A read-only root with a minimal Java runtime, its shared libraries, the game bridge and a class-data archive. No shell. `/tmp` exists and is read-only |
| Secrets | None. The environment is empty |
| Memory | 384 MB, no swap, enforced by cgroup; the JVM inside takes at most 160 MB of heap |
| CPU | 1 core |
| Threads | 256 |
| The game | Sent over the pipe and loaded from memory; at most 32 MB |

**System-call filter.** gVisor applies it to the game itself. Two kinds of refusal:

| Refusal | Calls | Why |
|---|---|---|
| The sandbox is killed | Starting a process (`execve`, `fork`, a `clone` that is not a thread), `ptrace`, `process_vm_*`, `unshare`, `setns`, `mount`, `chroot`, `pivot_root`, `memfd_create`, `io_uring_setup` | Neither the JVM nor an honest game makes them, so one is evidence of an attack |
| An error is returned | `socket`, `socketpair`, `clone3` | The C library and the JDK probe for these in ordinary use |

---

## 4. The launcher

One connection takes one sandbox: a booted one from the pool, or a new one if the pool is empty. The client sends no
parameters, so a compromised Game Host gains no more than blank sandboxes.

- **Pool.** Blank sandboxes hold no game, so any room can use any of them and the pool does not grow with the catalogue.
  Refilling starts one at a time, so it competes little with rooms being played.
- **Cap.** `SANDBOX_MAX` is the number of rooms; blank sandboxes in the pool are not counted. At the cap a connection is closed
  at once and the start is refused. The Platform is given the same number (`TURNBASE_MAX_SESSIONS_PER_HOST` in Compose,
  `gamehost.sandbox.maxRooms` in Helm), so it stops choosing the host in time. Sizing: `../deployment/local-environment.md` §7.9.
- **Limits are a condition for running.** The launcher sets up its cgroups first and exits if it cannot.
- **Sockets.** `launcher.sock` gives a sandbox, `status.sock` answers one question: how the sandboxes are (§8). Both are readable
  and writable by the Game Host's group only. A `launcher.sock` connection first carries the sandbox's id, 37 bytes, written by the launcher;
  everything after it comes from the sandbox.

| Setting | Default | Meaning |
|---|---|---|
| `SANDBOX_SOCKET` | `/run/turnbase-sandbox/launcher.sock` | Where it listens; `status.sock` is in the same directory |
| `SANDBOX_POOL_SIZE` | `2` | Blank sandboxes kept booted |
| `SANDBOX_MAX` | `50` | Rooms at one time; the pool comes on top |

**Its container** has no network (in Compose), a read-only root, no shell and `no-new-privileges`. Its first program, `launch.c`,
makes the container's own cgroup tree writable, drops every supplementary group, and becomes the launcher. The definition is `launcher.yml` in `turnbase-game-host/sandbox/`, together with both profiles. The tests start the launcher from
it, and `deploy/compose/sandbox/` in `turnbase-platform` holds copies (`../../implementation/conventions.md` §5).

**On Kubernetes** the launcher is a sidecar in every Game Host pod, with the same privileges (`gamehost-deployment.yaml`; needs
Kubernetes 1.33, cgroup v2 and x86-64 nodes). Three things differ from Compose:

- It shares the pod's network, because containers of a pod always do. `seccomp.json` still refuses it every internet socket.
- `seccomp.json` must be a file on the node. A DaemonSet of the chart writes it. On a new node the launcher can fail once with
  `CreateContainerError` until the file is there, then starts by itself.
- The namespace must allow the `privileged` Pod Security level, because of `SYS_ADMIN` and the DaemonSet's `hostPath`.

Every other capability is dropped. The process that runs a game holds none at all.

| Capability | Without it (tried by removing it) |
|---|---|
| `SYS_ADMIN` | No namespaces and no mounts; the start fails at the device filter of the sandbox's cgroup |
| `SYS_CHROOT` | gVisor's processes cannot lock themselves into an empty root; the sandbox exits before it starts |
| `SETUID`, `SETGID` | gVisor cannot become the unprivileged user 65534 and refuses to start |

`SYS_ADMIN` is broad, so two profiles say what it may be used for:

| Profile | Allows |
|---|---|
| `seccomp.json` | 247 system calls. Refused among others: internet sockets, 32-bit calls, the newer mount calls, every `bpf` command but the three for the cgroup device filter |
| `apparmor` | Exactly the mounts gVisor makes, each at its own place; only the programs of the image; writing only sandbox state and cgroups |

**AppArmor is needed, not optional.** Without it, whoever takes over the launcher can mount a second, writable `/proc` and
change settings of the host's kernel; that was tried and it worked. The profile must be loaded on the machine first
(`apparmor_parser -r`), on Kubernetes on every node, otherwise the container does not start there. Docker Desktop's kernel has no AppArmor and silently
ignores the setting, so **a sandbox stack on Docker Desktop is for development only**.

**Its image** holds a Java runtime, the gVisor programs a start needs and the launcher's classes, nothing of a distribution. The
known vulnerabilities that remain, and why, are in `turnbase-game-host/sandbox/README.md`.

---

## 5. The pipe

After the id (§4), `SandboxWire` defines length-prefixed frames, one reply per request:

- **Request:** `int id`, `byte op`, then a fixed number of `int length` + bytes for that `op`. The first request is `LOAD`,
  with the game's JAR. The others carry the same JSON texts as the calls of `game-host-internals.md` §3.3.
- **Reply:** `int id`, `byte status`, `int length`, bytes.

What the trusted side checks, and what happens if it fails:

| Check | Where | On failure |
|---|---|---|
| The reply answers this request, its status exists, its length is at most 24 MB | `SandboxWire.readReply` | Sandbox destroyed |
| It arrives within the handler timeout, and early enough when too many rooms are slow (§6) | `GameSandbox` | Sandbox destroyed |
| Memory is allocated as bytes arrive, never from a claimed length | `SandboxWire` | (a false length gains nothing) |
| The text is one complete envelope: at most 10 MB of state, 500,000 JSON tokens and 1,000 effects, nothing after it | `EnvelopeCodec` | The input fails; the sandbox stays |
| Every recipient is in the room | Platform, `EffectFanOut` | The effect is not delivered (`../api-design/websocket.md`) |
| Every player in a result took part | Platform, history recording | The outcome is not recorded |

A game can forge a well-formed reply to its own call. That gains it nothing: it could have returned the same value honestly.

---

## 6. Life of a sandbox

1. **Start.** The first call for a session connects to the launcher and sends the JAR. A sandbox that dies during this is
   replaced once, because a pooled one may have died while waiting.
2. **Play.** Calls for one session are made one at a time. Rooms do not share anything, so they do not wait for each other.
3. **Loss.** After a crash, a hang, a limit kill or a broken reply the room keeps its last stored state. Its next input starts
   a new sandbox and restores the session there from the Redis record.
4. **Idle.** A sandbox without a call for `turnbase.gamehost.context-idle-eviction` (5 minutes) is destroyed. The room continues in a
   new one as in step 3.
5. **End.** Ending the session closes the connection at once, even in the middle of a call, so a hung game does not
   outlive its room.

### Slow rooms

A call holds a Game Host thread until it ends, so rooms that hang could together take the threads honest rooms need. `CallLimits` bounds that:

- Every call has the handler timeout, 5 seconds. Honest moves answer in milliseconds.
- A call still running after one second needs one of `max-slow-calls` places (8). If none is free, its sandbox is destroyed at once.
  Up to that second nothing is counted, so honest rooms never compete for a place.
- A caller that finds its room busy waits one second freely. After that it needs a place too, only one caller per room may have
  one, and it waits at most the handler timeout longer. Otherwise it is refused with `ABORTED`, and its input is not run.

Loading a game takes no place, because no game code runs then; it has its own limit, the start timeout.

The platform waits for each call as well, and must not do so on the threads that read the players' sockets, because every room
shares those. `GameCallLanes` hands each call to a lane and frees the socket thread at once:

- Each session has one lane for actions and one for resyncs; each room has one for starting its game and
  one for everything else that needs the room (next paragraph). A lane runs its calls one at a time, in the order they arrived, on a
  virtual thread. A hanging game therefore delays only itself.
- What may wait in a lane is bounded: 16 actions, 64 resyncs, 2 starts, 64 room commands. More are refused at once, with the errors in
  [`room-websocket.md`](../api-design/room-websocket.md) *Error codes*, and never reach the game.
- The bound is per session, not per instance: hanging games could use up a shared one.

A start holds its room's lock for as long as the game takes, so everything else in that room has to wait. It waits in the room's own
lane (`RoomLane`), not on a socket thread:

- Room commands, chat messages, and sockets joining or leaving the room share that lane, so they keep their order. A `START_GAME`
  takes its turn there too, and is then handed to the start lane, so commands sent after it are refused and not held.
- A command that waited more than two seconds for its turn, or finds 64 waiting, is refused with `ROOM_UNAVAILABLE_RETRY`. One whose
  turn came in time waits up to two more seconds for the lock, so a player has an answer after about four at most.
- A socket that joined or left is never refused, because nobody could be told to try again. The connection limits bound how many
  there are.

Host selection still prefers a host that reports the game version (`game-host-internals.md` §11). It gains only the
download of the JAR, since a blank sandbox fits every game.

---

## 7. Failures

| What happened | Failure reported | `turnbase_sandbox_closed_total` | Launcher log `reason=` | `turnbase_sandbox_died_total` |
|---|---|---|---|---|
| Handler threw | `HANDLER_EXCEPTION` | (sandbox stays) | | |
| Entry class missing or wrong | `CODE_LOAD_ERROR` | `ROOM_ENDED` | `room-closed` | |
| No answer in time | `TIMEOUT` | `TIMEOUT` | `room-closed` | |
| Still running after one second with every slow place taken | `TIMEOUT` | `SLOW_LIMIT` | `room-closed` | |
| The room stayed busy with an earlier call (§6) | Transport `ABORTED`, the input is not run | (sandbox stays) | | |
| Bad frame | `MALFORMED_OUTPUT` | `MALFORMED_REPLY` | `room-closed` | |
| Bad envelope inside a good frame | `MALFORMED_OUTPUT` or `STATE_TOO_LARGE` | (sandbox stays) | | |
| Forbidden system call | `CONTEXT_CRASH` | `CRASHED` | `forbidden-syscall call=…` | `forbidden-syscall`, with the call |
| Over the memory limit | `CONTEXT_CRASH` | `CRASHED` | `limit-exceeded` | `limit-exceeded` |
| Heap full, or the game exited | `CONTEXT_CRASH` | `CRASHED` | `exit-3`, or its own code | `heap-full`, or `exited` |
| Launcher missing or at its cap | Transport `UNAVAILABLE`, the start is refused | | `refused: no capacity left` at the cap | |

---

## 8. Watching it

Two observers, both outside the sandbox. The launcher sees what a sandbox uses and how it died; the Game Host knows which game it
was and what was wrong with what it received. The alerts are in `../deployment/observability.md` §6.

| Signal | Source |
|---|---|
| `turnbase_sandbox_closed_total{reason}` | Game Host |
| `turnbase_sandbox_live`, `turnbase_sandbox_start_seconds` | Game Host |
| `turnbase_sandbox_slow_calls`: places taken now, of `max-slow-calls` | Game Host |
| `turnbase_sandbox_memory_bytes`, `turnbase_sandbox_cpu_seconds_total` `{gameId, gameVersion, sandbox}` | Launcher, from the sandbox's cgroup. A blank sandbox has `gameId="none"` |
| `turnbase_sandbox_died_total{gameId, gameVersion, reason, call}` | Launcher, for each sandbox that ended before its room did (§7) |
| `turnbase_sandbox_watched`: 1, or 0 when the launcher does not answer | Game Host |

`gameId` is the catalogue's. The Game Host logs each death as well (`Sandbox died`), with the sandbox's and the session's id.

**How it gets out of the launcher.** The launcher has no network, so nothing can scrape it. Every 5 seconds `SandboxMonitor` in the
Game Host reads `status.sock`: one line per sandbox with memory and CPU, one per recent death. The launcher remembers the last deaths, so a
missed question loses nothing. Whoever can read the socket learns only this.

**How a forbidden call gets its name.** The exit status proves that a sandbox was killed by the filter; only gVisor's debug log says for which
call. gVisor's runtime monitoring feed does not report calls the filter kills, and its metrics do not either, so neither is used. The log goes to
a pipe that the game's output cannot reach, and the launcher keeps its last 64 KB in memory:

- A game can make gVisor log without end. That costs the launcher no more than those 64 KB, and the line about the killed call is among the last.
- The log quotes text a game chose, such as file names. The launcher accepts only a whole line in gVisor's own form and takes the last one. If a game
  still managed to fake one, the alert would name a wrong call; that it fires does not depend on the log.
- If the line is not there, the call is `unknown`.

The name is the call the kernel saw, not what the game's code says. Java starts a program with `clone`, so that is the usual name for it, not `execve`.

---

## 9. Configuration of the Game Host

| Key | Default | Meaning |
|---|---|---|
| `turnbase.gamehost.sandbox.socket` | `/run/turnbase-sandbox/launcher.sock` | The launcher's socket |
| `turnbase.gamehost.sandbox.start-timeout` | `10s` | Longest wait for a sandbox to take its game |
| `turnbase.gamehost.sandbox.max-slow-calls` | `8` | How many calls may be slow at once (§6) |
| `turnbase.gamehost.context-idle-eviction` | `5m` | A sandbox unused for this long is destroyed (§6) |
| `turnbase.gamehost.handler-timeout` | `5s` | Longest a game may take to answer (`game-host-internals.md` §12) |

---

## 10. Tests

`SandboxedGamesIT` builds the sandbox image, starts it with Testcontainers with the privileges in `launcher.yml`, and plays a hostile game
(`HostileGame`) against it while a second room keeps playing. It covers the reach for files, network and launcher, process
starts and the name of the call they were killed for, a forged and flooded log, forged and oversized replies, exhaustion of heap, native memory, threads and CPU, abandoned rooms, more hanging rooms than may be slow, and recovery.
`LauncherPrivilegesIT` attacks from inside the launcher's container, as if the launcher had been taken over; the cases only AppArmor
stops are skipped where Docker has none, and run in CI.
`SandboxWireTest`, `SandboxGameRuntimeTest`, `SandboxMonitorTest` and `LogTailTest` cover the frame format, the life cycle, the metrics and the log without gVisor.

A new way to attack belongs in `HostileGame` with a row in `SandboxedGamesIT`.

---

## 11. Open

| Question | Item |
|---|---|
| A cluster with AppArmor and several nodes; the chart was tried on one local node without AppArmor | `IMP-M22-05` |
| Separate machines, simultaneous attacks | `IMP-M22-05` |
| Review by somebody who did not build it | `IMP-M22-08` |
| Side channels between sandboxes on one CPU | Not tested; in scope for `IMP-M22-08` |
