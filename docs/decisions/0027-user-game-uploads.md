# ADR-0027: Users upload games, a scan advises, and people decide

- **Status:** Accepted. Uploads stay switched off until `IMP-M23-13` is done
- **Date:** 2026-12-26, changed 2026-12-27 (decisions 1, 3 and 4: a scan table, stateless workers in a repository of their own)
- **Deciders:** Project owner (who may upload, the limits, separate scan workers, no minified code, when uploads open), Claude (the design)
- **Amends:** [ADR-0023](0023-every-game-in-its-own-gvisor-sandbox.md) decision 9 (when uploads may open)
- **Relates to:** [ADR-0007](0007-game-frontend-separate-domain.md) (game frontends on a separate domain),
  [ADR-0028](0028-seaweedfs-behind-the-s3-contract.md) (where the files are kept)
- **Executed by:** milestone **M23** in [`registry.md`](../implementation/registry.md)

## Context

Anyone can write a TurnBase game with the SDK, but only the operator can put one on the platform. This milestone opens the
platform to its users. Every game was already treated as untrusted (ADR-0023), so the question is not whether to trust
uploads, but how to notice bad ones early, stop them quickly and treat honest developers fairly.

## Decision

1. **Any registered user may upload**, within limits that are all configuration:

   | Limit | Default | Local stack |
   |---|---|---|
   | Minimum age of the account | 14 days | 0 |
   | Time between scans, per account | 1 hour, counted when a scan is **requested** | 0 |
   | Uploads in progress, per account | 1 | 1 |
   | Games per account | 10 | 10 |
   | Bundle size, packed / unpacked | 64 MB / 256 MB | same |

2. **The boundary does not move.** The gVisor sandbox contains the backend. A separate origin with a strict content policy contains the
   frontend. **The scan is a signal, never the boundary**, and a passed scan is never shown as proof that a game is safe.
3. **Scans run in separate, stateless worker containers** from a repository of their own, `turnbase-scan-worker`. The platform calls a worker
   over gRPC and hands it short-lived links to the files of that one version. A worker has no route to the internet, no database, no storage key
   and no login or admin password. The platform never opens an uploaded archive, and nobody runs uploaded code while scanning it.
4. **The queue is a table in PostgreSQL, `game_scan`, behind the interface `ScanQueue`.** One row per scan also gives a history, and lets a live
   version be scanned again. The version and its scan change in one transaction. A lease returns interrupted work to the queue, and three
   crashes end the scan.
5. **The rules are public and developers run the same scan.** `turnbase-check.jar` and the workers share one rule file with a version number.
   A rule may refuse a game only if it cannot hit an honest one by accident. All others are shown to the developer and the reviewer.
6. **Backends may use only an allowlist of Java packages**, checked in the bytecode.
7. **Minified frontends are refused.** A reviewer must be able to read the code. A source map is not enough, because nothing proves that it
   belongs to the code.
8. **A game starts private.** A person must approve it for the catalogue. An update of an approved game waits for review while the
   approved version stays live.
9. **Reports can pause a game, and only a person can take one down.** A pause needs both enough weighted reporters and a meaningful share of the
   recent players, so that a small group cannot stop a popular game. Running rooms finish.
10. **Every sanction has a reason, a log entry and one appeal.**
11. **Uploads open when our own checks have passed:** the hostile test game against the production profile running locally, and security
    reviews of the scan worker, the upload path, the administration page and the sandbox, with no serious finding open.
    `turnbase.uploads.enabled` stays as an emergency switch.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Scan inside the platform, with the queue in the database | Least work, but hostile archives would be opened beside accounts and login keys |
| A new gVisor sandbox for every scan | The strongest, but slower and more complex, while a scan runs no game code. Possible later |
| The queue in the version's own row | The first design. A live version could not wait for a rescan, and no history was kept |
| Workers that take work from the database themselves | The process that opens hostile files would hold a database password, and its repository would share tables with the platform |
| Redis Streams, RabbitMQ or a cloud queue | The version and the queue could disagree after a crash, unless an outbox table is added, which is a queue in the database again. Worth it when several services need the same work or scans load the database |
| A job library with a table of its own (db-scheduler) | Little gain over one query, and the history would still need our table |
| A list of forbidden calls instead of an allowlist | Reflection can hide what is really called, and such lists give many false alarms |
| Minified code with a source map | The map can be wrong or false, and no scan can tell |
| A fixed number of reports that pauses a game | Five false reports would stop a game with ten thousand players |
| Rescanning every game regularly | Costs much and finds little. Only popular and rising games are scanned again |

## Consequences

- **The platform gets a duty to act.** Reports, reviews and appeals need a person's time. The administration page
  (`admin-tooling.md` FR-ADM-003) exists for that and is reachable only on the server itself.
- **Honest developers pay a small price:** larger frontend files, a short allowlist, and an hour between tries. The public command is there so
  that they rarely need a second one.
- **A room can no longer live for ever.** It closes after 24 hours, so that an old version can be deleted.
- **Official games follow the same rules.** They are scanned by the same workers and stop minifying their code.

## What this does not prove

- **The security reviews before opening are our own.** They are made by the people and tools that built the system, and are not independent.
  ADR-0023 asked for a reviewer who did not build it. The owner decided on 2026-12-26 to open without one; `IMP-M22-08` stays open and still
  asks for one.
- **The hostile game is tested on one computer**, not in a deployed environment.
- **A scan cannot judge** impersonation, stolen pictures, hateful or illegal content, or readable code that misleads. Reviewers and
  reports have to.
- **The numbers for pausing a game are a starting point.** No source gives correct ones.
- **The legal duties of a host** (in the EU, a way to report illegal content and a stated reason for each restriction) were considered in the
  design. No lawyer has checked them.
