# ADR-0026: The database is scaled in steps, each started by a measurement

- **Status:** Accepted
- **Date:** 2026-12-26
- **Deciders:** Project owner (the question: how does PostgreSQL scale in production), Claude (the design)
- **Relates to:** [ADR-0020](0020-platform-horizontal-scaling.md) (several platform instances), [ADR-0021](0021-deployment-profiles.md) (the two profiles),
  [ADR-0025](0025-continuous-encrypted-backups.md) (backups are not replicas)
- **Executed by:** `IMP-M22-22`, `IMP-M22-23` (step 1 only)

## Context

The load tests named the database, or the connections to it, as the first thing to break. The platform runs as several instances and Game Hosts can be added,
but PostgreSQL is one server that all of them share.

Two facts make this easier than it sounds. A move in a game writes nothing to PostgreSQL: the state of a running game is in Redis. PostgreSQL works when a room is
created, joined, started or finished, and when somebody reads their profile or history. And only finished games accumulate, because closed rooms are deleted after seven days.

Measured on 2026-12-26 ([report](../../loadtest/reports/2026-12-26-m22-room-churn.md)): most of the trouble was a mistake in one statement, which made all joins of a game wait for each
other. With it fixed, one platform instance on 3 CPUs reaches its own limit while PostgreSQL uses about 2 of its 4.

## Decision

Take the cheapest step that the measurements ask for, and no step before that.

| Step | What | When |
|---|---|---|
| 1 | **Use the database less**: short transactions, few statements, no lock that rooms share, no statement that slows down with history | Always. Done for creating and joining rooms |
| 2 | **More platform instances**, 10 connections each | The platform's CPU is the limit. Automatic in the Kubernetes profile, up to three |
| 3 | **A larger PostgreSQL server** | Its CPU stays above 70%, or commits wait for the disk, while step 1 has nothing left to give |
| 4 | **PgBouncer** in front of PostgreSQL, sharing connections by transaction | A fifth platform instance: five need 50 connections, which is all of `max_connections`, and migrations and operators need some |
| 5 | **A read replica** for history, profiles and the game catalogue | Reads that may be a second old are a large part of the database's work |
| 6 | **`game_history_entry` split by month** | The table no longer fits in memory, or its maintenance is felt |

**There is no sharding.** Splitting players over several databases would make friends, invitations and history cross them. Steps 3 to 6 come first and are far cheaper.

**The pool stays 10.** Pools of 20 and 40 made no more rooms.

## What the later steps need

- **Step 4.** With connections shared by transaction, [PgBouncer does not support](https://www.pgbouncer.org/features.html) session-level advisory locks, `SET` or `LISTEN`. The
  platform's own code uses none of them. Flyway takes such a lock while it migrates, and must keep a direct connection. It has a connection setting of its own since
  `IMP-M22-18`, which today points to the same address. The driver's prepared statements need `max_prepared_statements` in PgBouncer.
- **Step 5.** Only reads that nothing is decided from may go to the replica. Whether somebody may join a room is always read from the primary. A replica also lets a service
  survive the loss of its primary, but switching over is a feature of the provider's managed PostgreSQL and is not built here.
- **Step 6.** A partitioned table needs the month in its primary key and in the unique key on session and user. That key is what stops a game from being recorded
  twice, so the change needs care and not only a migration.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A larger pool now | Measured: it moves the waiting and makes no more rooms. Three instances with 40 each would need 120 connections |
| PgBouncer now | One more service to run and to fail, for 30 connections that PostgreSQL holds without trouble |
| Commits that do not wait for the disk (`synchronous_commit = off`) | Faster, and a crash could lose a game's result that a player has already seen |
| Another database, such as a distributed one | Solves a size this platform does not have, at the price of every guarantee the code relies on |

## Consequences

- **Each step has a number that starts it.** Grafana shows the platform's CPU (*JVM and Database*), the connections waiting and the slowest statements.
- **PostgreSQL's own CPU is not in Grafana**, although step 3 needs it. A managed PostgreSQL shows it in the provider's console; on one server, `docker stats` does.
- **One PostgreSQL stays a single point of failure** in the single-server profile. The backups cover its loss, with minutes of downtime.
- **Not shown:** steps 2 to 6 at the sizes named. The figures come from one machine with 8 CPUs and one platform instance. The triggers of steps 3, 5 and 6 are judgement and should be
  corrected by the first real load.
