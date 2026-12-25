# Backup and restore

How the single server ([ADR-0021](../../decisions/0021-deployment-profiles.md)) survives the loss of its disk, a mistake, or an intruder. Why it is
built this way is [ADR-0025](../../decisions/0025-continuous-encrypted-backups.md). It meets `platform-operations.md` FR-BKP-001…006, NFR-BKP-001,
NFR-BKP-002 and FR-ALERT-012. The steps for an operator are in `turnbase-platform/deploy/runbooks/Restore.md`.

```bash
make up-backup                        # the stack with backups, and a stand-in for the remote store
deploy/backup/test/round-trip.sh      # lose a server and restore it, with throwaway data, about 4 minutes
```

## 1. What is copied

| What | How | How often | Lost at most |
|---|---|---|---|
| The database | A full copy, plus every change since (PostgreSQL's write-ahead log) | Daily; changes at once when a 16 MB file is full, otherwise every 5 minutes | About 5 minutes |
| Uploaded games | New files are copied | Every minute | 1 minute |
| Which accounts were deleted by their owners | One empty object per account | Every minute | 1 minute |

Redis is not copied. It holds games in progress, and a restored database would not match it: those rooms go back to the lobby.

Not in the backup, on purpose: passwords, signing keys, `.env` and the private key.

## 2. The parts

- **`postgres`** hands each finished file of changes to the store before it forgets it.
- **`backup`**, a container that sees the database's files read-only, does the rest once a minute, checks every hour that no file of
  changes is missing, and tells Prometheus.
- **`restore`** is never started with the stack. `deploy/backup/restore.sh` runs it.

`docker-compose.backup.yml` adds them, and the core stack runs without them. The settings are the `TURNBASE_BACKUP_*` variables in `.env.example`.

## 3. Who can do what

| | Add | Read the store | Delete | Decrypt |
|---|---|---|---|---|
| The server, and whoever takes it over | yes | yes | **no** | **no** |
| The store's own rules | – | – | after 30 days | no |
| The operator, with the private key | yes | yes | yes | yes |

An intruder could overwrite a backup with rubbish. The store keeps the earlier version for 30 days, and an operator can bring it back.

Each database writes to a place of its own, named after PostgreSQL's identifier for it, so a new and empty server cannot mix its changes into the
backups of the one it replaces.

## 4. What a restore does

1. Refuses if the server already holds a database, unless told to replace it. The replaced one is kept in a volume of its own.
2. Fetches the newest full copy before the chosen moment, and plays the changes up to it.
3. Gives the database roles the passwords of *this* server.
4. Empties Redis, and brings back game files that are missing.
5. Starts the platform once, in a mode in which it serves nobody: it deletes the accounts on the list again, ends every session (`revoked_reason`
   `RESTORED`) and stops.
6. Starts the stack, and names every game whose files are missing.

A restore starts a new history (a *timeline* in PostgreSQL). The old one stays in the store, so choosing the wrong moment can be corrected.

## 5. What the test shows

`round-trip.sh` runs in the pipeline for every change. It uses two servers that share nothing but the store, with different passwords, and checks that:

- a full copy appears without anybody asking, the server's credential cannot delete it, and it is not readable;
- a restore to a moment undoes a mistake made after it, and an account deleted since stays deleted;
- a new server gets everything back, across the earlier restore, and all sessions have ended;
- the wrong private key, a database in the way and missing game files are each named;
- the new server makes a full copy of its own, and the first history can still be reached.

Measured 2026-12-25 on a developer's machine with a very small database: **64 to 67 seconds** for a restore, most of it two starts of the platform.
A larger database adds the time of its download. NFR-BKP-002 has not been measured at its 1 GB.

Also tried by hand: a full copy that is killed halfway is ignored, and the next one succeeds.

## 6. Known limits

- A deletion or upload in the last minute before a loss may be missing. The restore names a game without files; nobody can name a lost deletion.
- The oldest moment is about 29 days back. A server that is off for more than 30 days has no backups left.
- An intruder on the server can stop new backups. The alerts say so only if they are delivered somewhere else ([observability.md](observability.md) §6).
- `docker-compose.backup-store.yml` puts the store on the same machine. It is for trying and testing, and is no backup.
- No restore from a real remote store has been done, because nothing is deployed (ADR-0024).
