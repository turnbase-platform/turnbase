## Last Session Summary

**Date:** 2026-12-25 (session 311): **`IMP-M22-20` and `IMP-M22-21` done: "Restore it", the third step of the resilience programme.**

- **Automatic backups** for the single server: `make up-backup`. The database's changes are saved within about five minutes, a full copy every day, game files every minute. Decision: [ADR-0025](docs/decisions/0025-continuous-encrypted-backups.md).
- **An intruder on the server can neither delete nor read them.** The server's credential only adds, and the private key is with the operator.
- **One command restores**, on the same or a new server, to the end or to a chosen moment. Accounts deleted since are deleted again, and everybody logs in anew. About one minute for a very small database.
- **The pipeline loses a server and restores it for every change** (`deploy/backup/test/round-trip.sh`). Four alerts, their runbooks and a dashboard row watch the running backup.
- **Not shown:** a restore from a real remote store, and of a large database ([`backup-and-restore.md`](docs/specs/deployment/backup-and-restore.md) §6).

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **CodeQL on the frontend's `f8f2ce5` is red** through a `Not Found` from GitHub's own API, not our code. The next push runs it again.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Nothing in M22 can go on without the cloud.** `IMP-M22-05` and `IMP-M22-08` are the open items.
- **Postponed by the owner, do not start:** the deployment. It still lacks the server's setup, a Compose file fit for the internet and a deployment command. `IMP-M22-05` waits for it, and `IMP-M22-08` for `IMP-M22-05`.
- **Agreed with the owner: the resilience programme.** 1 *See it*, 2 *Break it* and 3 *Restore it* are done. **Next: 4 *Scale it*** (shorter database use in room create and join, measured before and after; an ADR on the later steps), 5 *Show it* (results, limits and incident reports; the stale README).
- **Left over from *Break it*:** the first errors after a platform start are missing from the error rate and the 15-day tile (`observability.md` §6); a Game Host that freezes with its connections open is not drilled.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
