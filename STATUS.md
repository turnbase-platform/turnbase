## Last Session Summary

**Date:** 2026-12-26 (session 313): **milestone M23 opened, games uploaded by users. `IMP-M23-01` to `IMP-M23-03` done.**

- **[ADR-0027](docs/decisions/0027-user-game-uploads.md):** any registered user may upload, separate workers scan every version, reports can pause a game and only a person can take one down. Uploads stay off until the hostile-game test and our own security reviews pass (`IMP-M23-13`).
- **[ADR-0028](docs/decisions/0028-seaweedfs-behind-the-s3-contract.md):** the S3 API is the storage contract. SeaweedFS replaces MinIO for game files; the backups stay on MinIO.
- **SeaweedFS stores the games** in Compose, the chart and the tests. The platform and the Game Host have a key each, and the Game Host's can only read the backends it runs. A contract test decides which other store may be used.
- **An existing local stack needs its games copied or a fresh start** ([`local-environment.md`](docs/specs/deployment/local-environment.md) §5), and new variables in `.env`.
- **The chart has not been installed on a cluster since this change;** it was rendered and checked only.
- **`turnbase-check.jar` checks a finished game** the way the platform will at upload: 28 rules in one file with a version, each with a reason and a fix, published as the [game guidelines](https://github.com/turnbase-platform/turnbase-sdk/blob/master/docs/game-guidelines.md). The harness prints the same findings and still starts the game. Both official games pass and are no longer minified; the hostile test game does not pass (40 findings).
- **One upload check for everybody:** `BundleCheck` holds the size limits, the validity checks and the content rules. The command, the harness and, from `IMP-M23-04`, the platform's scan workers call it, so they cannot drift apart. It is released in `turnbase-sdk` 0.2.0. The platform still uses 0.1.0, without the content rules, until the workers exist.
- **Requirements:** new `FR-SCAN`, `FR-RPRT` and `FR-SANC`; an update of a Verified game now waits for review instead of losing its badge; rooms live at most 24 hours.
- **The register** has the fourteen items of M23. `IMP-M23-14`, added 2026-12-27, covers uploaded games when the SDK or the rules change.

## Current State

- **Phase 1; M23 open** (games uploaded by users). **M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `turnbase-common` 0.1.0 and `turnbase-sdk` 0.2.0 are released.
- **Official games only.** No public upload opens before `IMP-M23-13` (ADR-0027). The independent review, `IMP-M22-08`, stays open.
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Next: `IMP-M23-04`**, the scan workers and the queue. A worker is stateless and gets a repository of its own, `turnbase-scan-worker`. The platform holds the queue and signs every link. The steps are in [the plan](docs/superpowers/plans/2026-12-26-user-game-uploads.md).
- **Nothing in M22 can go on without the cloud.** `IMP-M22-05` and `IMP-M22-08` are the open items.
- **Postponed by the owner, do not start:** the deployment. It still lacks the server's setup, a Compose file fit for the internet and a deployment command. `IMP-M22-05` waits for it, and `IMP-M22-08` for `IMP-M22-05`.
- **After M23:** other features and UI/UX improvements that the owner has in mind.
- **The resilience programme is finished:** *See it*, *Break it*, *Restore it*, *Scale it*, *Show it*.
- **Left over from *Break it*:** the first errors after a platform start are missing from the error rate and the 15-day tile (`observability.md` §6); a Game Host that freezes with its connections open is not drilled.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
