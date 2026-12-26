## Last Session Summary

**Date:** 2026-12-26 (session 312): **`IMP-M22-24` done: "Show it", the last step of the resilience programme.** `IMP-M22-22` and `IMP-M22-23` ("Scale it") were done earlier the same day.

- **[`docs/reliability.md`](docs/reliability.md)** says what happens when each part fails, what data can be lost, how much was carried, and what has not been shown.
- **[Incident reports](docs/incidents/INDEX.md)** for six faults: cause, fix, and what guards against each now.
- **The README is current again,** and its quickstart was followed from a fresh public clone with empty caches. New pictures.
- **That run found the sixth fault.** Replacing the platform's container, as every update does under Compose, took the whole site down (`502`) until the frontend was restarted, and logged everybody out. Both fixed. A tenth drill, `platform-replace`, guards it.
- **Taking the new pictures found a small one.** Whoever opened a room first saw the other player as "Disconnected" for good. The badge now follows the list of held seats.
- **Not shown:** the chart's part of that fix (the proxy's full service name) was rendered and checked, not run on a cluster.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Nothing in M22 can go on without the cloud.** `IMP-M22-05` and `IMP-M22-08` are the open items.
- **Postponed by the owner, do not start:** the deployment. It still lacks the server's setup, a Compose file fit for the internet and a deployment command. `IMP-M22-05` waits for it, and `IMP-M22-08` for `IMP-M22-05`.
- **Next: features and UI/UX improvements that the owner has in mind.** Ask which.
- **The resilience programme is finished:** *See it*, *Break it*, *Restore it*, *Scale it*, *Show it*.
- **Left over from *Break it*:** the first errors after a platform start are missing from the error rate and the 15-day tile (`observability.md` §6); a Game Host that freezes with its connections open is not drilled.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
