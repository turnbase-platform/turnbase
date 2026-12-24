## Last Session Summary

**Date:** 2026-12-24 (session 309): **`IMP-M22-16` and `IMP-M22-17` done: "See it", the first step of the resilience programme.**

- **Alerts:** seven new ones: `GameSessionFailureRate`, `ReconciliationRepairsPersist`, `TeardownOwed`, `ServiceDown`, `GameStartsFailing`, `PostgresDown`, `RedisDown`. Every alert links to a runbook page in `turnbase-platform/deploy/runbooks/`, and CI fails for an alert without a page.
- **Dashboards:** reliability (where to look first), room lifecycle, Redis by concern, PostgreSQL with its slowest queries. Compose and the chart use the same files. PostgreSQL and Redis have exporters, only with the monitoring on.
- **Tried for real:** PostgreSQL, Redis and the Game Host were each stopped on the local stack. Only the right alert fired, after 51 to 75 s, and it cleared.
- **The drills found two faults, fixed:** Prometheus evaluated rules once a minute, so alerts came up to a minute late; and a scrape of the platform waited for Redis, so with Redis down the platform looked down too.
- **They also found a worse one, open:** the first point under *Break it* below.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Nothing in M22 can go on without the cloud.** `IMP-M22-05` and `IMP-M22-08` are the open items.
- **Postponed by the owner, do not start:** the deployment. It still lacks the server's setup, a Compose file fit for the internet, a deployment command, the backup job and a tested restore. `IMP-M22-05` waits for it, and `IMP-M22-08` for `IMP-M22-05`.
- **Agreed with the owner: the resilience programme.** 1 *See it* is done. **Next: 2 *Break it*** (repeatable failure drills, and fixing what they find), then 3 *Restore it* (backups and a tested restore, locally), 4 *Scale it* (shorter database use in room create and join, an ADR on the later steps), 5 *Show it* (results, limits and incident reports; the stale README).
- **What *Break it* starts with, found in session 309:**
  1. **A Redis outage of more than 10 s stops a Compose setup until someone restarts the platform.** The platform gives up its rooms and reports itself broken, as designed (`RoomOwnershipService.selfEvictInstance`), and expects a restart. Kubernetes restarts it; Compose does not act on an unhealthy container, and the platform's service has no restart policy. No room can be joined, the Game Host cannot be started, and every alert clears. The runbook `RedisDown` has the manual step.
  2. A Redis command waits 60 s (the client's default, never set), so requests hang while Redis is down.
  3. `/actuator/health/readiness` says `UP` without Redis, while `local-environment.md` §3 says it reports PostgreSQL, Redis and MinIO.
  4. The reconciliation job reports a Redis timeout as `database_unavailable`.
  5. No test stops PostgreSQL or Redis, and no metric counts the games moved off a dead Game Host.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
