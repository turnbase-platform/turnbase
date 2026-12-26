# ADR-0028: The S3 API is the storage contract, and SeaweedFS serves it where there is no provider

- **Status:** Accepted
- **Date:** 2026-12-26
- **Deciders:** Project owner (SeaweedFS if a trial holds up), Claude (the trial, the contract)
- **Relates to:** [ADR-0021](0021-deployment-profiles.md) (the two profiles), [ADR-0024](0024-single-server-on-ovhcloud.md) (the single server),
  [ADR-0025](0025-continuous-encrypted-backups.md) (the backup store, which does not change), [ADR-0027](0027-user-game-uploads.md) (what needs it)
- **Executed by:** `IMP-M23-02`; `IMP-M23-04` adds the scan workers, which have no key

## Context

Game bundles need a store that works the same on a laptop, on one small server and at a cloud provider. MinIO held them so far. Its community
edition was [archived in 2026](https://stormdevelopments.ca/blog/minio-s-community-edition-is-archived-what-still-runs-in-2026/), and the project
runs a community fork of it.

User uploads also ask for more than before. A browser writes to the store directly, with a URL that must fix the size, the
content and that nothing is overwritten. And only the services that need a file may read it: today the platform and the Game Host share one
key that can write and delete everything.

## Decision

1. **The S3 API is the abstraction.** `ArtifactStore` in the platform stays the only code there that knows it, and uses no feature of a single product.
2. **A contract test decides which store may be used.** It passes on SeaweedFS and can be pointed at any provider by environment variables. A
   provider is not used before it passes.
3. **SeaweedFS 4.59 runs on a laptop and on the single server.** In a cloud, the provider's own object storage takes its place.
4. **Four areas, and one key for each service:**

   | Area | Written by | Read by |
   |---|---|---|
   | `incoming/` | the browser, by signed URL | scan worker, by signed URL |
   | `published/`, the frontend files | scan worker, by signed URL | platform |
   | `artifacts/`, the backend JAR | scan worker, by signed URL | Game Host |
   | `accepted/`, the bundle as uploaded, for rescans | platform, copied inside the store | scan worker, by signed URL |

   The platform signs every link, so its key can write. Until the scan workers exist (`IMP-M23-04`), it also does their part.
5. **The address in a signed URL is a setting of its own**, separate from the address the services use inside their network.
6. **The backup store stays on MinIO.** It relies on locks that stop the server from deleting its backups, and those have not been tried
   on SeaweedFS.

## Evidence

Tried on 2026-12-26 with the platform's AWS SDK and 512 MB of memory for the store:

| Tried | Result |
|---|---|
| Signed upload with another size, other bytes, after its expiry, or onto an existing file | Refused by the store itself |
| Rules for browsers, per bucket | Work. The MinIO fork does not support them and allowed any site |
| Keys limited to an area | Work. The Game Host's key reads `artifacts/` and is refused everywhere else |
| Ready after a start | About 3 seconds |
| Killed hard | Files intact |
| An upload of 256 MB | Works, 323 MB of memory in use |
| Full disk | Uploads fail with an error, older files stay readable |

Without a limit SeaweedFS takes more memory than MinIO: 790 MB against 461 MB after the same upload.

## Four things that need care

- **Its internal services have no password.** They listen only inside the container. The S3 port stays reachable, and so does an administration port that
  refuses callers without a signing key.
- **It sends usage statistics to its makers** unless told not to. This is switched off.
- **Deleting a file frees the disk only after a clean-up run.** The store therefore stops taking uploads before the disk is full.
- **Its files on disk differ from MinIO's.** An existing local stack starts afresh or copies its files.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Stay on the MinIO fork | Browser rules only for the whole server, and an uncertain future |
| Files on a disk, served by the platform | A second code path beside the cloud's, and uploads would pass through the platform |
| Files in PostgreSQL | The database is already the first thing to become busy (ADR-0026) |
| A provider's storage for local work too | Local development would need an account and the internet |

## Consequences

- **One store is one copy.** On a laptop and on the single server, the backups cover its loss, not the store.
- **A stolen Game Host key can no longer change a game**, only read the backends.
- **Not shown:** the contract test has not been run against a cloud provider, because nothing is deployed.
