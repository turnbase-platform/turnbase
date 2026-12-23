## Last Session Summary

**Date:** 2026-12-23 (session 307): **`IMP-M22-14` done: no game is lost when a Game Host dies or a Platform instance stops.**

- **Cause, Game Host:** the games were never gone, their state was in Redis. Only a move took a session off a dead host, but clients sync first after a crash, so nobody did. And every call that found the same host gone counted as a failure of the game. Now a sync moves the session too, and one lost host counts once.
- **Cause, Platform:** a client that reached the wrong instance was refused without being told the right one. Now the refusal and every room read name the owner, and the browser opens a new socket to it. The load-test client was wrong in the same way and is corrected.
- **Tried for real:** two Platforms and two Game Hosts in Compose. Game Host killed: 2 games lost before, 0 in three runs after. Both killed at once: 4 before, 0 in two runs after.
- **Not shown:** the one game that the October run lost with a stopped Platform did not repeat in the old code; tests and a browser sent to the wrong instance show its cause. The large cluster run was not repeated.
- **Remains:** with every Game Host dead, recovery took up to 28.4 s of the 30 s allowed, the time a Game Host needs to boot. A join still finds the owner by retrying.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Nothing in M22 can go on without the cloud.** `IMP-M22-05` and `IMP-M22-08` are the open items.
- **Postponed by the owner, do not start:** the deployment. It still lacks the server's setup, a Compose file fit for the internet, a deployment command, the backup job and a tested restore. `IMP-M22-05` waits for it, and `IMP-M22-08` for `IMP-M22-05`.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
