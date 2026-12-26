# One hanging game could stall everybody

**Found** 2026-12-22 by reading the code while games moved into sandboxes. **Fixed** the same day.

## What happened

Nothing yet, outside a test. The question was: if every game is untrusted, what can one that never answers do? It could not escape its sandbox, but it could make the
platform wait, and the platform waited in places that all rooms share.

## Why

- When a player left a room, the platform told the game while holding a database connection and the room's lock. A game that hung kept both. There are 10
  connections for everybody.
- The regular clean-up of rooms made the same call, so one hanging game stopped the clean-up of all rooms.
- Moves waited for the game on the threads that serve all WebSocket messages, four per processor. A few hanging games would have used them up.

## What changed

- The Game Host ends a call into a game after 5 seconds ([`75137c3`](https://github.com/turnbase-platform/turnbase-game-host/commit/75137c3)).
- No call into a game holds a database connection or a lock ([`27fba38`](https://github.com/turnbase-platform/turnbase-platform/commit/27fba38)).
- Each game's calls wait in a queue of their own, away from the shared threads. The queues have limits, and past them a player is told that the game is busy
  ([`d65f550`](https://github.com/turnbase-platform/turnbase-platform/commit/d65f550), [`2c421b9`](https://github.com/turnbase-platform/turnbase-platform/commit/2c421b9)).

## What guards it now

- `HangingGamesIT`: games that hang during moves or while starting delay nobody else, in the game or in the lobby.
- `InlineLeaveDispatchIT`: leaving a hung game returns at once and holds no database connection, and the clean-up goes on.
- `GameCallLanesTest` and `RoomLaneTest`: the queues and their limits.
- The alert `GamesHanging`.

## What we learned

- A sandbox protects the machine from the game. It does not protect the platform from *waiting* for the game. That needs limits of its own.
- Never wait for code you do not trust while holding something others need.
