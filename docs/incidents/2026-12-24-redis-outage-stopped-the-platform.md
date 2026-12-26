# A short Redis outage stopped the platform for good

**Found** 2026-12-24 by the first failure drill. **Fixed** 2026-12-25.

## What happened

The drill stopped Redis for 20 seconds and started it again. The platform never came back. Moves, chat and requests for the game's state got no answer at all, and
only a restart by hand would have helped.

The next drills found related faults. With PostgreSQL away, a logged-in player was told they were *not logged in*. After the platform process crashed, the
game never came back either.

## Why

- A platform instance holds a lease on its rooms in Redis, 10 seconds long, so that two instances never run the same room. When the lease runs out, the instance gives up its
  rooms and declares itself broken, expecting to be restarted. Kubernetes does that. **Docker Compose does not**, and that is the setup for a small server.
- Every failure while checking a login was answered with "not logged in", even when the database could not be asked.
- The waiting limits were defaults nobody had chosen: 60 seconds for Redis, 30 for a database connection, about 30 for a Game Host.
- A failed message over the WebSocket was logged, and its sender told nothing.

## What changed

- An instance that has declared itself broken ends its own process, and both Compose and Kubernetes start it again.
- Limits a player can bear: 3 seconds for Redis, 5 for the database, 2 for connecting to a Game Host.
- An outage is reported as `503`, temporarily unavailable, and every move, command and chat message gets an answer.

Commits: [platform `5f46aa1`](https://github.com/turnbase-platform/turnbase-platform/commit/5f46aa1),
[Game Host `ff3eed0`](https://github.com/turnbase-platform/turnbase-game-host/commit/ff3eed0),
[frontend `f8f2ce5`](https://github.com/turnbase-platform/turnbase-frontend/commit/f8f2ce5).

After the same 20-second outage, both players are now back in their game 40 seconds after Redis returns, with every earlier move.

## What guards it now

The [failure drills](../specs/deployment/failure-drills.md), and `BrokenInstanceExitTest`, `OutagesTest`, `GlobalExceptionHandlerIT`, `SessionAuthenticationFilterTest` and
`GameHostChannelsTest`. The drills are run by hand, not in the pipeline.

## What we learned

- "It will be restarted" is a dependency like any other. It held in one of our two setups.
- A test checked that the instance *declares* itself broken, and it passed. Only turning Redis off showed that nobody was listening.
