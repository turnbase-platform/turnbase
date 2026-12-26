# Incident reports

Six faults that would have hurt players, how each was found, and what now guards against it. TurnBase has no live instance, so **no real player was
affected**: all were found on development machines, by using the product, by following the README, by load tests, by failure drills or by reading the code.

| Found | Incident | Found by | State |
|---|---|---|---|
| 2026-10-17 | [Games would not start until a restart by hand](2026-10-17-games-would-not-start.md) | Using a fresh installation | Mitigated in October, cause removed 2026-12-22 |
| 2026-10-31 | [Games were lost when their Game Host died](2026-10-31-games-lost-with-a-game-host.md) | A load test that kills processes | Fixed 2026-12-23. One part was never reproduced |
| 2026-12-22 | [One hanging game could stall everybody](2026-12-22-one-hanging-game-could-stall-everybody.md) | Reading the code | Fixed 2026-12-22 |
| 2026-12-24 | [A short Redis outage stopped the platform for good](2026-12-24-redis-outage-stopped-the-platform.md) | The first failure drill | Fixed 2026-12-25 |
| 2026-12-26 | [Every join waited for every other join](2026-12-26-every-join-waited-for-every-other.md) | Asking why the database was the bottleneck | Fixed 2026-12-26 |
| 2026-12-26 | [Updating the platform took the site down](2026-12-26-updating-the-platform-took-the-site-down.md) | Following the README on a fresh copy | Fixed 2026-12-26 |

A new report is one file named by the date the fault was found, with these parts: what happened, why, what changed, what guards it now, what we learned.
Test names refer to `turnbase-platform` unless another repository is named.
