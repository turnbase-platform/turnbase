# ADR-0025: Continuous, encrypted backups that the server can neither delete nor read

- **Status:** Accepted
- **Date:** 2026-12-25
- **Deciders:** Project owner (the goal: resilience before features), Claude (the design)
- **Relates to:** [ADR-0021](0021-deployment-profiles.md) (the single-instance profile), [ADR-0024](0024-single-server-on-ovhcloud.md) (its
  hosted form, which lacked this), [ADR-0004](0004-account-erasure-pseudonymization.md) (deleted accounts must stay deleted)
- **Executed by:** `IMP-M22-20`, `IMP-M22-21`

## Context

The single-server profile keeps accounts, history and uploaded games on one disk. Losing it lost everything. The platform runs games that
nobody trusts on the same machine (ADR-0023), so a backup must also survive somebody who has taken over the server: they would delete or
encrypt the backups first.

## Decision

1. **PostgreSQL's changes are archived all the time**, at the latest every five minutes, and a full copy is made every day. Together they restore the
   database to any moment of about the last 29 days. The tool is [WAL-G](https://github.com/wal-g/wal-g). Game files are copied every minute.
2. **The backups are somewhere else**, in any S3-compatible store. The server's credential can add and read, not delete. The store keeps
   overwritten objects for 30 days and removes old backups by itself.
3. **The server can encrypt and not decrypt.** It holds a public key. The private key is with the operator only, in a password manager, and comes to a server for
   the minutes of a restore.
4. **One command restores**, `deploy/backup/restore.sh`, on the same server or a new one, to the end or to a moment. It keeps the database it replaces.
5. **A restore does not undo what users asked for.** The backup keeps a list of deleted accounts outside the database, and the platform deletes them again
   before it serves anybody. All sessions end, because a restored database has forgotten which were revoked.
6. **A backup is trusted only when it was restored.** A test loses a server and restores it, and the pipeline runs it for every change. Four alerts watch the running backup.
7. **The Kubernetes profile uses the backup of its managed PostgreSQL**, which offers the same recovery to a moment. It is not built twice.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A nightly `pg_dump` | Simple, and loses up to a day. It cannot go back to the minute before a mistake |
| pgBackRest | The most complete tool of its kind. It manages its store itself, so it needs to change and delete objects there, and its encryption uses one secret that the server must hold. Both contradict decisions 2 and 3 |
| A second PostgreSQL that follows the first | Protects against a dead machine, not against a mistake or an attacker: both are copied at once. It belongs to a later step, scaling |
| The provider's weekly image of the server | Loses up to a week, and is a copy of a running database. It stays as a second net |

## Consequences

- **At most about five minutes of data are lost**, one minute for deletions and game files.
- **Losing the private key loses every backup.** Nobody can recover it. The runbook says to try it a few times a year.
- **The backup needs its own care:** signing keys, passwords and the private key itself are not in it. New ones work: the restore
  puts the new server's passwords into the database.
- **A full archive disk stops the database** in the end: PostgreSQL keeps changes until they are handed over. `WalArchivingStuck` fires after ten minutes.
- **Not encrypted by us:** the game files, which players download anyway, and the identifiers of deleted accounts.
- **A server that is off for more than 30 days** has no backup left: the store expired them all.
- **An intruder can still read what the running server holds**, and can stop new backups. They cannot take back those already made.
- **The stand-in store for one machine is not a backup.** It exists to try and to test the procedure.
- **Not shown yet:** a restore from a real remote store, and of a large database. The test's database is small, and most of its minute is the
  platform starting.
