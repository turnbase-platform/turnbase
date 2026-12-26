## Last Session Summary

**Date:** 2026-12-26 (session 312): **`IMP-M22-22` and `IMP-M22-23` done: "Scale it", the fourth step of the resilience programme.**

- **A mistake found and removed:** every join locked one row that all rooms of a game share, so joins of different rooms waited for each other. About 30% more rooms per second without it ([report](loadtest/reports/2026-12-26-m22-room-churn.md)).
- **Less database work:** 31 statements per room instead of 40, and 13 connections borrowed instead of 17. No further speed-up that the runs can show.
- **The pool stays at 10.** 20 and 40 made no more rooms: the platform's CPU is the limit now. Grafana shows that CPU (*JVM and Database*).
- **The later steps are decided, each with the measurement that starts it** ([ADR-0026](docs/decisions/0026-scaling-the-database-in-steps.md)): more platform instances, a larger server, PgBouncer, a read replica, history split by month. No sharding.
- **Not shown:** several platform instances on one database, and the load-test ceilings with this build. Both need a larger machine than this one.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **CodeQL on the frontend's `f8f2ce5` is red** through a `Not Found` from GitHub's own API, not our code. The next push runs it again.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Nothing in M22 can go on without the cloud.** `IMP-M22-05` and `IMP-M22-08` are the open items.
- **Postponed by the owner, do not start:** the deployment. It still lacks the server's setup, a Compose file fit for the internet and a deployment command. `IMP-M22-05` waits for it, and `IMP-M22-08` for `IMP-M22-05`.
- **Next: features and UI/UX improvements that the owner has in mind.** Ask which.
- **Agreed with the owner: the resilience programme.** 1 *See it*, 2 *Break it*, 3 *Restore it* and 4 *Scale it* are done. Left: 5 *Show it* (results, limits and incident reports; the stale README). Documentation only, so it can wait until after the features.
- **Left over from *Break it*:** the first errors after a platform start are missing from the error rate and the 15-day tile (`observability.md` §6); a Game Host that freezes with its connections open is not drilled.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
