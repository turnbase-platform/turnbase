# Reliability

What happens to a game when part of TurnBase fails, how data survives, how problems are noticed, and what has not been shown. Every claim links to
the test, drill or measurement behind it.

**No live instance exists.** All of this was measured on one developer's machine or in the build pipeline, not in production.

## When a part fails

Each failure was caused on purpose while two players were in a game. *Back* is the time from the repair, from the crash, or from the moment the old container stops, until both see their game again.

| What fails | What players see | Back after |
|---|---|---|
| Redis (holds running games), away for 20 s | Moves and room requests are refused within 3 s | 40 s |
| PostgreSQL (accounts, rooms, history), away for 20 s | Moves still work. Creating or joining a room is refused after 5 s | 1 s |
| The file store (game bundles), away for 20 s | Nothing, in a game that is already running | At once |
| The Game Host (runs the games), away for 20 s | Moves are refused after 2 s. Rooms can still be created | 17 s |
| The Game Host crashes | A pause | 19 s |
| One game's sandbox crashes | A pause in that room | 6 s |
| The platform crashes | A reconnect | 28 s |
| The platform is replaced by a new container, as an update does | A reconnect | 32 s |

**No move that had been played before the failure was lost in any drill, and nobody had to repair anything by hand.** A move made *during* an outage
can be lost, and its player is told. All ten drills, with the results before and after the fixes, are in
[failure-drills.md](specs/deployment/failure-drills.md); `node scripts/failure-drills.mjs` repeats them in about 9 minutes.

This works because the state of a running game is written to Redis after every move and never lives only in a process. Any platform instance or Game Host can
continue any game ([ADR-0020](decisions/0020-platform-horizontal-scaling.md)).

**The file store is a single copy.** Before its disk is full, at less than 2 GiB of free space, it stops taking new games and keeps serving the ones it has.
Deleting a game frees the disk only after the store's own clean-up run.

## When a game misbehaves

Every game counts as untrusted, official ones too. Each room's game runs in a [gVisor sandbox](specs/game-host/game-sandbox.md) of its own, with no network and
limited memory. A call into a game ends after 5 seconds. Games that hang delay neither other rooms nor the database, which
[a test checks](https://github.com/turnbase-platform/turnbase-platform/blob/master/src/test/java/io/turnbase/platform/room/HangingGamesIT.java)
([incident 3](incidents/2026-12-22-one-hanging-game-could-stall-everybody.md)).

## When data is lost

| Data | Lost at most | How it comes back |
|---|---|---|
| Accounts, friends, rooms, history | About 5 minutes | Daily full copy plus every change since, to any moment in the last 29 days or so |
| Uploaded games | 1 minute | Copied every minute |
| Games in progress | All of them, if Redis loses its data | Not backed up. The rooms go back to the lobby |

Backups are encrypted, and the server that writes them can neither decrypt nor delete them. A restore took **64 to 67 seconds** with a very small database; a
larger one adds its download time. [For every change to the platform](https://github.com/turnbase-platform/turnbase-platform/blob/master/deploy/backup/test/round-trip.sh),
the pipeline destroys a server and restores it on a new one. Design and limits: [backup-and-restore.md](specs/deployment/backup-and-restore.md).

## How a problem is noticed

Prometheus evaluates the [alert rules](specs/deployment/observability.md#6-alert-routing), and each alert has a
[page that says what to do](https://github.com/turnbase-platform/turnbase-platform/tree/master/deploy/runbooks). The build fails if an alert has no page.
Grafana's *Reliability* dashboard shows the state of every part, the share of requests that worked, and the age of the backups.

## How much it carries

| Measured | Result | Machine |
|---|---|---|
| Most games at once with every latency target met | 220 pairs of players, 440 connections ([report](../loadtest/reports/2026-10-24-m18-ramp-to-break.md)) | One laptop, 16 CPUs, one platform instance |
| The same with two to three platform instances | 170 pairs ([report](../loadtest/reports/2026-10-31-m18-scaled-ramp-to-break.md)) | The same laptop, shared by all instances |
| Held for an hour | 119 pairs, 770,040 games, none abandoned ([report](../loadtest/reports/2026-10-31-m18-sustained-high.md)) | The same |

The load came from scripts that play far faster than people do. **The targets of 500 games at once and 5,000 connections were not reached.** The database's next
steps, and the measurement that starts each, are decided in [ADR-0026](decisions/0026-scaling-the-database-in-steps.md).

## What has not been shown

- **Real players, a real network and a real server.** The deployment is prepared and has never been applied ([ADR-0024](decisions/0024-single-server-on-ovhcloud.md)).
- **The load results with today's sandboxes.** They are from October, before every game got a gVisor sandbox, and have not been repeated.
- **More speed from more machines.** Several instances were only tried on one laptop, where they share its processors.
- **Repeatability of the recovery times.** Each drill's times come from one run.
- **A Game Host that freezes without closing its connections.** By design a call to it ends after 35 s. No drill covers it.
- **The loss of the only PostgreSQL or Redis.** There is one of each. While one is away, no room can be created or joined.
- **A restore from a real remote store, or of a large database.**
- **An independent security review.** Until there is one, the public cannot upload games ([ADR-0023](decisions/0023-every-game-in-its-own-gvisor-sandbox.md)).

What went wrong on the way here is in the [incident reports](incidents/INDEX.md).
