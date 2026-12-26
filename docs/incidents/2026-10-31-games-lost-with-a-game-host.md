# Games were lost when their Game Host died

**Found** 2026-10-31 by a load test that kills processes. **Fixed** 2026-12-23. The loss of one game with a *platform* instance was never reproduced.

## What happened

The test killed one process at a time while games were running. Killing a Game Host cost 4 of the watched games. Shutting a platform instance down normally cost 1.
Games are meant to survive both.

## Why

The first explanation in the report was that the games had existed only in the dead process's memory. **That was wrong.** Their state was in Redis, as designed.
Nobody went to get it:

1. Only a *move* made the platform look for another Game Host. Two players who were both waiting and asking for the current state never triggered it.
2. Every failed call to the same dead host counted as a failure of the *game*. After three, the platform ended the game.
3. A player who reconnected to a platform instance that did not own the room was refused, without being told which one did.

## What changed

- A request for the state now moves a game to another host too, and a dead host counts once
  ([`85ba923`](https://github.com/turnbase-platform/turnbase-platform/commit/85ba923)).
- A refusal names the instance that owns the room, and the browser reconnects there
  ([`528776f`](https://github.com/turnbase-platform/turnbase-frontend/commit/528776f)).

| Same test, before and after | Before | After |
|---|---|---|
| One Game Host killed | 2 games lost | 0 in three runs, 179 games finished |
| Both Game Hosts killed | 4 games lost | 0 in two runs, slowest recovery 28.4 s |

## What guards it now

`HostFailureReassignmentIT`, `RoomCommandControllerIT.aSubscriptionRefusedByANonOwnerNamesTheOwner`, `RoomControllerIT.aNonOwningInstanceServesTheRoomAndNamesItsOwner`, the
frontend's `roomSocket.test.ts`, and the `gamehost-stop` and `gamehost-crash` [drills](../specs/deployment/failure-drills.md).

## What is still open

The one game lost with a platform instance did not happen again, so its cause is a guess: the third fault above fits. The original test on Kubernetes has not been
repeated since the fix; the runs in the table used Docker Compose.

## What we learned

- A plausible explanation in a report is not a finding. This one stood for seven weeks and pointed at the wrong part.
- Storing the state safely is half of recovery. Something must also fetch it, whatever the players happen to be doing.

Evidence: [failover report](../../loadtest/reports/2026-10-31-m18-failover.md) with its correction.
