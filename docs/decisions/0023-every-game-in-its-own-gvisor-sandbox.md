# ADR-0023: Every game is untrusted and runs in its own gVisor sandbox

- **Status:** Accepted
- **Date:** 2026-12-22
- **Deciders:** Project owner
- **Supersedes:** [ADR-0006](0006-game-trust-model-java-official-only.md) §1–4 (official games are trusted),
  [ADR-0005](0005-game-sandbox-espresso-spike.md) (Espresso as the runtime),
  [ADR-0019](0019-shared-espresso-engine.md) (shared engine), and the gVisor deferral in
  [ADR-0001](0001-local-first-mvp-platform.md) §3
- **Amends:** [ADR-0018](0018-game-start-resilience.md) §2 (the wedge supervisor loses its main reason)
- **Executed by:** milestone **M22** in [`registry.md`](../implementation/registry.md) (`IMP-M22-01…08`)
- **Designed in:** [`game-sandbox.md`](../specs/game-host/game-sandbox.md)

> **In force.** `IMP-M22-07` made the sandbox the only runtime on 2026-12-22 and removed Espresso. Uploads stay closed.
>
> **Amended 2026-12-22 (owner):** `IMP-M22-07` did not wait for the deployed environment. The condition was that the launcher
> has fewer privileges (`IMP-M22-03`), slow games are bounded (`IMP-M22-04`) and the sandbox has run on a local Kubernetes.
> The measurements on separate machines (`IMP-M22-05`) follow, and uploads still wait for the review (`IMP-M22-08`).
> Two consequences are accepted: there is no other runtime to switch back to, and games run on x86-64 machines only.

## Context

Two problems have one cause, games running inside the Game Host's own JVM under Espresso.

- **Security.** The spike of ADR-0005 showed that Espresso on GraalVM CE does not stop a game from reaching the
  file system or the network, and cannot cap its memory. ADR-0006 answered by trusting the games: official ones
  only. The platform's purpose is that anyone can write a game and upload it.
- **Speed.** A cold game start took about 20 s on the development machine, some cold boots hang and need an
  outside process to kill them (ADR-0018), and a JVM can create only twelve contexts in its life (ADR-0019).

The owner set two rules: security comes first, with **no separate treatment of official games**, and a cold
start must be under 10 s, preferably far less.

ADR-0001 deferred gVisor partly because `runsc` was unavailable on Docker Desktop with WSL2. That no longer
holds: the prototype runs there with gVisor's `systrap` platform, which needs no hardware virtualisation.

## Decision

1. **Every game is untrusted**, official ones included. There is one path for running a game and no trusted tier.
2. **One sandbox per room.** A game runs in an ordinary Java 21 process (minimal JRE, no Espresso) inside gVisor.
   A sandbox serves one room, is destroyed when the room ends or the game misbehaves, and is never reused.
3. **There is nothing in it to steal or reach.** No network, no credentials, no writable disk, no other room. Its only
   connection is one pipe to the Game Host. It has hard limits: 384 MB of memory, 1 CPU, 256 threads. System
   calls no game needs, such as starting a process, end the sandbox.
4. **Every reply is hostile.** The Game Host checks size, format and timing, and the platform checks
   the recipients, before either acts on one.
5. **Only a small launcher may create sandboxes.** It is a separate container without network or credentials.
   The Game Host asks it over one Unix socket and has no privileges of its own.
6. **Fail closed.** If the launcher or gVisor is missing, no game starts. There is no fallback to Espresso.
7. **Starts come from a pool** of blank, already booted sandboxes. A blank one fits any game, so the pool does
   not grow with the catalogue. When it is empty, a sandbox boots from a class-data archive.
8. **What a sandbox does is watched from outside it.** Forbidden calls, limit kills, malformed replies and hangs are
   counted by the launcher and the Game Host and raise alerts.
9. **Uploads stay closed** until the hostile test game passes in the deployed environment **and** somebody who did not
   build this has reviewed the design. When they open, a version is pinned by hash and can be disabled at
   once. Scanning an upload is a signal, never the boundary.
   **Amended 2026-12-26 by [ADR-0027](0027-user-game-uploads.md):** uploads open after the hostile game has passed against the production
   profile running locally and after our own security reviews, which are not independent.
10. **The launcher is replaceable.** The Game Host knows a socket and a wire format, not gVisor. Kata Containers or
    Firecracker can take its place if a hardware boundary is wanted later.

## Evidence

One development machine (Docker Desktop, WSL2), one CPU per sandbox. These are not production figures.

**Speed.** 160 of 160 starts succeeded, 40 of each kind, with no hang.

| Start | Tic-Tac-Toe, median / max | 7 Wonders Duel, median / max | Target |
|---|---|---|---|
| From the pool | 71 / 79 ms | 366 / 447 ms | under 500 ms |
| Cold | 769 / 873 ms | 1174 / 1219 ms | under 2 s |

A whole 7 Wonders Duel match through the platform: 67 moves, median 29 ms, maximum 76 ms. Two idle sandboxes and
the launcher use 114 MB; one running 7 Wonders Duel match added about 49 MB (a single measurement).

**Security.** A deliberately hostile game attacked from inside while another match kept playing.

| Attack | Result |
|---|---|
| Reach the network, the host's files or the launcher | Failed |
| Start a process | Sandbox killed, alert raised |
| Forge, garble or oversize a reply | Rejected; only the hostile room failed |
| Exhaust heap, native memory, threads or CPU | Sandbox ended after 0.3 to 30 s; the other match answered every move, maximum 27 ms |
| 18 hung games abandoned in 14 s | Never more than 4 sandboxes alive; the other match answered every move, maximum 48 ms |

Killing the launcher in mid-match refused new games at once and left the Game Host healthy. The launcher was
back about 2 s after it was started again, and the match continued from its stored state.

The work also found a fault that does not depend on the sandbox: a game that hung while a player was leaving held a
database connection, the room lock and the platform's deadline sweep. The platform branch fixes it.

## What this does not prove

- **Nobody independent has reviewed it.** The attacks were written by the author of the defence.
- **gVisor is software.** A bug in it, or in the kernel under it, could let a game out. A production sandbox should
  therefore run on machines that hold neither the database nor the platform.
- **The launcher is still privileged.** `IMP-M22-03` reduced it from six Linux capabilities to four and gave it seccomp and
  AppArmor profiles of its own, but `SYS_ADMIN` remains, and on a machine without AppArmor it is enough to reach the host.
- **Reading another room's data** was not attacked directly: there is no path to it from inside, but side channels
  between sandboxes on one CPU were not tested.
- **Several exhausting attacks at the same time** were not tried; they ran one after another.
- **Kubernetes was not tried**, only Docker Compose. The launcher needs a writable cgroup tree there too.
- **gVisor's own metrics and its runtime monitoring feed are not connected.** Monitoring rests on the launcher's log and the
  Game Host's counters.

## Consequences

- **Gained:** the isolation that `platform-architecture.md` FR-CTX-003 to FR-CTX-008 ask for and ADR-0006 waived; starts well inside
  the target; and no more twelve-context limit or Espresso boot hang.
- **Memory grows per room**, not per game version, so capacity planning changes.
  `SANDBOX_MAX` (16 in the prototype, 50 since `IMP-M22-07`) caps the live sandboxes on one launcher.
- **Static state is no longer shared** between rooms of one game version. The `TurnBaseGame` contract is unchanged, and both
  official games ran without changes.
- **A new privileged component** has to be built, patched and watched. gVisor updates become security updates.
- **JavaScript and Python** games need a runtime inside the sandbox instead of a Truffle language in the Game Host.
- **GraalVM is no longer needed.** ADR-0006 chose it so that one Game Host could run several languages. That still holds
  without it: the Game Host, the launcher and the pipe are the same for every language, and a language adds a runner and
  a runtime inside the sandbox, and an SDK. Espresso, its boot watchdog and the GraalVM base image were removed in
  `IMP-M22-07`.

## Work

| Step | Item |
|---|---|
| Amend the documents below | `IMP-M22-01` |
| Bring the prototype to production quality and merge it, Espresso still the default | `IMP-M22-02` |
| Reduce the launcher's privileges: fewer capabilities, seccomp and AppArmor profiles of its own | `IMP-M22-03` |
| Shorten the 30 s handler limit and bound how many Game Host threads slow games can hold | `IMP-M22-04` |
| After Espresso is gone: run it in the M22 environment on separate machines and repeat the start and attack measurements there, including simultaneous attacks | `IMP-M22-05` |
| Connect gVisor's metrics and runtime monitoring feed | `IMP-M22-06` |
| Run it on a local Kubernetes, make the sandbox the default and remove Espresso (before `IMP-M22-05`) | `IMP-M22-07` |
| Have the design reviewed independently; only then consider opening uploads | `IMP-M22-08` |

## Affected documents

- `docs/requirements/platform-architecture.md` — the trust note, FR-CTX-001 to FR-CTX-012 (above all FR-CTX-001, one context per game
  version), OQ-001 and OQ-002
- `docs/requirements/game-contracts.md` — the trust note, CON-001, CON-005, and NFR-REL-002 if the handler limit changes
- `docs/requirements/game-development-experience.md` — official-only Java
- `docs/specs/game-host/game-host-internals.md` — runtime, limits, boot and warm-up
- `docs/specs/manifest/manifest-schema.md`, `docs/specs/manifest/bundle-format.md`,
  `docs/specs/api-design/file-uploads.md` — the per-runtime trust policy
- `docs/specs/deployment/local-environment.md`, `docs/specs/deployment/observability.md` — the launcher, its alerts and its dashboard
- `docs/specs/flows/` 02, 03, 05, 06 and 08 — where they name Espresso or a shared context
