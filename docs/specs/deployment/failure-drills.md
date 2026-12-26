# Failure drills

What happens to a game when a part of the platform fails, measured on the local Compose stack (`IMP-M22-18`,
`IMP-M22-19`). One script breaks one part at a time while two players are in a game, puts back only that part,
and touches nothing else. The rule it checks: **a player is always answered, and everything recovers without an
operator.**

```bash
node scripts/failure-drills.mjs                       # all ten, about 9 minutes
node scripts/failure-drills.mjs redis-stop            # one of them
node scripts/failure-drills.mjs --alerts redis-stop   # and wait for its alert to fire and to clear
```

It needs Docker, Node 22, the `:dev` images and the seed bundles, and uses a Compose project of its own.

## What is broken, and how

| Drill | What it does |
|---|---|
| `redis-stop`, `postgres-stop`, `storage-stop`, `gamehost-stop` | Stops the container for 20 s, twice the 10 s ownership lease. A connection is refused, or nothing is at the address |
| `redis-freeze`, `postgres-freeze` | Pauses the container for 20 s. Connections stay open and nothing answers, which is what a network fault looks like |
| `gamehost-crash`, `sandbox-crash`, `platform-crash` | Kills the process, as a crash or the out-of-memory killer would. The restart policy starts it again |
| `platform-replace` | Puts a new container in its place, at another address, as an update does |

During an outage each drill checks that eight room requests sent at once are answered within 8 s, that the
platform still answers as alive, and that a move and a request for the state are each answered. If the drill
broke PostgreSQL or Redis, the requests must get a `503`. After the repair it checks that both players are back
and stay connected, that no earlier move is lost, that the game can be played to its end, that a new game
starts, and that every service is healthy.

## Results

Before: 2026-12-24, before `IMP-M22-18`. After: 2026-12-25. `platform-replace` was added and run before and after its fix on 2026-12-26. One run each, on a developer's machine. *Back* is
the time from the repair, from the crash, or from the moment the old container stops, until both players see their game again.

| Drill | A room request | | A move / a state request | | Back | |
|---|---|---|---|---|---|---|
| | *Before* | *After* | *Before* | *After* | *Before* | *After* |
| `redis-stop` | `500`/`504` after 60 s | `503` after 3 s | no answer / no answer | refused after 3 s / error after 3 s | **never** | 40 s |
| `redis-freeze` | `500`/`504` after 60 s | `503` after 3 s | no answer / no answer | refused after 3 s / error after 3 s | **never** | 40 s |
| `postgres-stop` | **`401`** after 30 s | `503` after 5 s | not checked | played at once / error after 5 s | 11 s | 1 s |
| `postgres-freeze` | **`401`** after 30 s | `503` after 5 s | not checked | played at once / error after 5 s | at once | at once |
| `storage-stop` | created | created | not checked | played / state, at once | at once | at once |
| `gamehost-stop` | `500` at once | created | not checked | refused after 2 s / error after 2 s | not recorded | 17 s |
| `gamehost-crash` | – | – | – | – | 23 s | 19 s |
| `sandbox-crash` | – | – | – | – | 42 s | 6 s |
| `platform-crash` | – | – | – | – | **never** | 28 s |
| `platform-replace` | – | – | – | – | **never** | 32 s |

No earlier move was lost in any drill.

## What the drills found

- **A Redis outage longer than the lease stopped the platform for good.** An instance that loses its lease gives
  up its rooms and waits to be restarted. Kubernetes restarts it, Compose did not. The instance now ends its own
  process, and both restart it.
- **An outage was reported as something else.** With PostgreSQL away, a logged-in player was told `401`, not
  logged in. Now it is `503 service-unavailable`.
- **Waiting had no limit that fitted a player.** A Redis command waited 60 s, a database connection 30 s, and a
  connection to a vanished Game Host about 30 s. They now wait 3 s, 5 s and 2 s.
- **Silence.** Moves, state requests, room commands and chat sent during an outage got no answer at all. Each now
  gets an error.
- **Room requests sent by one player at the same moment left that player in several rooms.** They now leave the
  player in one.
- **A replaced platform was never found again.** The frontend's nginx had looked its address up once, at start, so every
  request got a `502`. It now looks again, at most 5 s later. Behind that, the new container had made a new key for
  logins, so everybody was logged out. The key now outlives the container
  ([incident](../../incidents/2026-12-26-updating-the-platform-took-the-site-down.md)).
- **A database that hung raised the wrong alert.** Its exporter hung with it, so the alert named the monitor, not
  PostgreSQL or Redis. And one outage could send two alerts, the cause and its slow answers. Now the cause is named
  and is the only alert sent ([observability.md](observability.md) §6).

## Known limits

- After a Redis outage longer than the lease, the platform restarts once. Players who came back in its first
  seconds are disconnected again and reconnect by themselves. That restart is most of the 40 s.
- A move made during an outage can be lost (`platform-architecture.md` FR-ROUTE-003). Its player is told.
- A Game Host that freezes with its connections open is not drilled. A call to it ends at the 35 s deadline
  ([orchestration-gamehost-protocol.md](../internal-grpc/orchestration-gamehost-protocol.md)).
- There is one PostgreSQL and one Redis. While either is away, no room can be created or joined.
- The loss of their data has a test of its own: [backup-and-restore.md](backup-and-restore.md) §5.
