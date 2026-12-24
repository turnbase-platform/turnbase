## Last Session Summary

**Date:** 2026-12-24 (session 308): **`IMP-M22-15` done: the lobby stands still and shows how a game start is going.**

- **Progress:** after Start, everyone in the room sees three steps, the current one in a sentence, and the time so far. The server repeats the phase every 3 s over the socket already open; nothing polls. The lobby stays until the game itself reports ready.
- **Honest text:** it says "everything is working" only while the server keeps saying so. Whoever reloads during a start is told the room is busy and enters on their own afterwards.
- **Layout:** one status card is always there. Before, messages pushed the players down by up to 212 px on desktop and 260 px on a phone; now nothing moves between waiting, ready, starting and failed.
- **Fault fixed on the way:** an unexpected fault during a start left the lobby waiting for ever; now every start ends in started or failed.
- **ASCII only** in everything the platform and both games show; the frontend's lint refuses the rest. Games already seeded keep their old text until reseeded on a fresh stack.
- **npm advisories** fixed in the frontend, both games and the SDK (vite, cross-spawn, minimatch, parse5, semver, ws, react-router), with releases at least a week old. One low finding stays in the SDK: `tsup` pins an esbuild whose development server has a fault on Windows, and we never run that server.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Nothing in M22 can go on without the cloud.** `IMP-M22-05` and `IMP-M22-08` are the open items.
- **Postponed by the owner, do not start:** the deployment. It still lacks the server's setup, a Compose file fit for the internet, a deployment command, the backup job and a tested restore. `IMP-M22-05` waits for it, and `IMP-M22-08` for `IMP-M22-05`.
- **Agreed with the owner, next: the resilience programme.** 1 *See it* (the missing alerts, a reliability dashboard, a short runbook per alert, database query monitoring; design first, for approval), 2 *Break it* (repeatable failure drills), 3 *Restore it* (backups and a tested restore, locally), 4 *Scale it* (shorter database use in room create and join, an ADR on the later steps), 5 *Show it* (results, limits and incident reports; the stale README).
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
