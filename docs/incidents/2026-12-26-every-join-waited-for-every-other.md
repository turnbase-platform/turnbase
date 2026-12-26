# Every join waited for every other join

**Seen** in the load tests of October 2026 as a database at its limit. **Cause found and fixed** 2026-12-26.

## What happened

Under load, creating and joining rooms slowed down before anything else did, with all 10 database connections in use. The obvious remedies were a bigger database or more
connections.

## Why

To join, the platform locks the room, so that two players cannot take the last seat. The statement also read the version of the game being played, and
`for update` locks **every row a statement reads**. All rooms of a game share that one row. Joins of different rooms therefore waited for each other, each
holding a database connection while it waited.

## What changed

The statement locks the room and nothing else ([`4c22751`](https://github.com/turnbase-platform/turnbase-platform/commit/4c22751)). In the same change, a room's life from
creation to close takes 31 statements instead of 40.

| Measured on one 8-CPU machine | Result |
|---|---|
| Rooms per second without the shared lock | About 30% more |
| Pools of 20 and 40 connections instead of 10 | No more rooms. The platform's processor is the limit now |

## What guards it now

- `RoomControllerIT.anUncommittedJoinBlocksNoOtherRoomOfTheSameGame`
- `RoomControllerIT.aJoinThatWaitedForTheRoomSeesTheSeatTakenMeanwhile`: the lock still does its job
- `GamePathQueryCostIT`: fails if the number of statements grows

## What we learned

- "The database is the bottleneck" describes a symptom. A bigger server would have hidden a mistake in one statement.
- Connections all in use can mean that they wait for each other, not that there are too few.

Evidence: [report](../../loadtest/reports/2026-12-26-m22-room-churn.md). What comes next for the database: [ADR-0026](../decisions/0026-scaling-the-database-in-steps.md).
