## Last Session Summary

**Date:** 2026-12-22 (session 300) — **ADR-0023 accepted: every game is untrusted and gets a gVisor sandbox of its own. The runtime is merged; Espresso is still the default.**

- **Why:** Espresso cannot keep a hostile game from files, network or memory, and a cold start took about 20 s. The owner wants one rule for all games, official or not.
- **Built (`IMP-M22-02`):** in `turnbase-game-host` a launcher (its own image, no network) that starts, pools and stops gVisor sandboxes, one per room, and a Game Host side that treats every reply as hostile; in `turnbase-platform` the overlay `docker-compose.sandbox.yml`, four alerts and the *Game sandboxes* dashboard. Switched on with `TURNBASE_GAMEHOST_RUNTIME=sandbox`.
- **Measured on one laptop:** 160 of 160 starts succeeded; from the pool, Tic-Tac-Toe 71 ms and 7 Wonders Duel 366 ms (median); without a ready sandbox 0.8 s and 1.2 s. 7 Wonders Duel moves: median 29 ms, at most 76 ms.
- **Tested:** `SandboxedGamesIT` plays a hostile game against real gVisor (32 tests): files, network, processes, forged and oversized replies, exhausted memory, threads and CPU, while another room keeps playing.
- **Documents (`IMP-M22-01`):** new [`game-sandbox.md`](docs/specs/game-host/game-sandbox.md); requirements, specs, flows and five older ADRs follow ADR-0023; M22 opened with `IMP-M22-01…08`.
- **Also:** Tomcat 11.0.30 in both backends; CVE-2026-118028 (CRITICAL, up to 11.0.27) had turned the platform pipeline red.
- **Not tested:** Kubernetes, separate machines, several exhausting games at once, side channels.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-07` (sandbox is the default) and `IMP-M22-08` (independent review).
- **The launcher image** has no CRITICAL vulnerability and 99 HIGH ones, mostly in parts it does not need; `IMP-M22-03` trims it.
- **Known defect, not registered:** a room can stay `IN_PROGRESS` after its last player has left. `GraceDeadlineSweepJob.announceOne` commits `lost_announced_at` before it closes the room, and a failed close is never retried.
- **Known test drift:** five specs in `turnbase-frontend/e2e` expect "The game is over." where the UI says "Match over".
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- `IMP-M22-03` (fewer launcher privileges, smaller image) and `IMP-M22-04` (shorter handler limit): both can start now.
- Then `IMP-M22-07`: sandbox on local Kubernetes, sandbox the default, Espresso and GraalVM removed. It now comes
  **before** the cloud work (owner, 2026-12-22; ADR-0023 amended).
- **Design the deployment part of M22** (ADR-0021), the way M21 was planned. `IMP-M22-05` needs the environment it creates.
- Fix the abandoned-room defect above.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
