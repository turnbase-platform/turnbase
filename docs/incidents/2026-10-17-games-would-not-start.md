# Games would not start until a restart by hand

**Found** 2026-10-17 on a fresh installation. **Mitigated** in October 2026. **Cause removed** 2026-12-22.

## What happened

In a lobby where everyone was ready, *Start* failed with "The game could not be started". It went on failing until somebody restarted the Game Host. The message named
no cause, and before it appeared the screen showed nothing new for up to 35 seconds.

## Why

Four faults together:

1. **The Game Host froze while starting its first game**, in 5 of 23 cold starts. Games then ran inside Espresso, a Java virtual machine within the Java virtual
   machine. Two of its threads blocked each other over a lock in the system's C library, and the whole process stopped. It was still alive, so nothing restarted it.
2. **The platform kept using a dead connection** after the Game Host had restarted, and reported the first failure as final.
3. **It did not wait** for a Game Host that was seconds away from being ready.
4. **It told nobody anything** while this went on.

## What changed

- The platform waits for a host, tries again, and sets a host aside that does not answer. The lobby shows what is happening, and a failure names its reason.
- A small process outside the Java virtual machine restarted a frozen Game Host in 16 to 17 seconds. A first version inside it could log the freeze but not act on it,
  because nothing in a frozen process runs.
- Starting a game in advance, meant to hide the slow start, made the freeze likelier (11 of 40 cold starts, against 2 of 40 without) and was turned off.
- On 2026-12-22 Espresso was removed ([`b9ba0bd`](https://github.com/turnbase-platform/turnbase-game-host/commit/b9ba0bd)). Every game now runs in a gVisor sandbox with an
  ordinary Java. A cold start of Tic-Tac-Toe fell from about 20 seconds to 0.77 (median), and 160 of 160 measured starts succeeded.

## What guards it now

The alert `GameStartsFailing`, and the `gamehost-stop` and `gamehost-crash` [drills](../specs/deployment/failure-drills.md), each of which starts a new game after the repair.

## What we learned

- Something that watches a process must live outside it.
- Mitigation kept games starting for two months. Only removing the component ended the fault.

Decisions: [ADR-0018](../decisions/0018-game-start-resilience.md), [ADR-0023](../decisions/0023-every-game-in-its-own-gvisor-sandbox.md).
