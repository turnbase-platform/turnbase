## Last Session Summary

**Date:** 2026-12-25 (session 310): **`IMP-M22-18` and `IMP-M22-19` done: "Break it", the second step of the resilience programme.**

- **Failure drills:** `node scripts/failure-drills.mjs` breaks PostgreSQL, Redis, the object storage, the Game Host, its sandbox launcher and the platform, one at a time during a game. All nine pass. Results before and after: [`failure-drills.md`](docs/specs/deployment/failure-drills.md).
- **A Redis outage no longer needs an operator.** A platform that lost its lease ends its own process and is started again. The Compose services have a restart policy, so a stack left running also comes back with Docker.
- **An outage is said in seconds:** `503` after 3 to 5 s, no longer `401`, `500` or a minute of silence. Moves, state requests, room commands and chat get an error answer.
- **Also found and fixed:** one player's simultaneous creates or joins left them in several rooms; a hanging database raised the alert of its monitor instead of its own; one outage sent two alerts.
- **Checked:** the drills, the outage drills with alerts, `recovery-test.mjs` (graceful and killed), and the full tests of the platform, the Game Host and the frontend (62 browser tests included).
- **One red run that is not ours:** CodeQL on the frontend's `f8f2ce5` failed in the job that scans workflow files, on a `Not Found` from GitHub's own API, and GitHub refuses a rerun. Those files did not change; the TypeScript scan passed. The next push runs it again.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Nothing in M22 can go on without the cloud.** `IMP-M22-05` and `IMP-M22-08` are the open items.
- **Postponed by the owner, do not start:** the deployment. It still lacks the server's setup, a Compose file fit for the internet, a deployment command, the backup job and a tested restore. `IMP-M22-05` waits for it, and `IMP-M22-08` for `IMP-M22-05`.
- **Agreed with the owner: the resilience programme.** 1 *See it* and 2 *Break it* are done. **Next: 3 *Restore it*** (automatic backups and a tested restore, locally), then 4 *Scale it* (shorter database use in room create and join, measured before and after; an ADR on the later steps), 5 *Show it* (results, limits and incident reports; the stale README).
- **Left over from *Break it*:** the first errors after a platform start are missing from the error rate and the 15-day tile (`observability.md` §6); a Game Host that freezes with its connections open is not drilled.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
