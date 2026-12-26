# Platform to scan worker protocol

The contract is [scanworker.proto](scanworker.proto). It carries out [ADR-0027](../../decisions/0027-user-game-uploads.md)
decisions 3 and 4 and `game-development-experience.md` FR-SCAN-001 to FR-SCAN-005.

## One call per scan

| Step | Message | Meaning |
|---|---|---|
| 1 | platform: `StartScan` | A link to the bundle, the limits, and what only the platform knows |
| 2 | worker: `ScanAccepted` | The worker is free and starts |
| 3 | worker: `ScanResult` | Findings, and for a passed bundle the manifest and the files to publish |
| 4 | platform: `StoreFiles` | One signed link per file. Left out when the version did not pass; the platform then ends the call |
| 5 | worker: `FilesStored` | Every file is stored |

One stream is used instead of two calls so that the bundle is downloaded once, and so that the worker that checked it also stores it.

## Failures

| What happens | Status | Attempt used |
|---|---|---|
| Worker is busy | `RESOURCE_EXHAUSTED` before `ScanAccepted` | No |
| No worker reachable | `UNAVAILABLE` before `ScanAccepted` | No |
| The worker cannot read or write the store | `UNAVAILABLE` after `ScanAccepted` | Yes |
| Worker crashes or is killed | `UNAVAILABLE` after `ScanAccepted` | Yes |
| A scan takes longer than the worker allows | The worker ends its own process | Yes |
| The platform's deadline passes | `DEADLINE_EXCEEDED` | Yes |

The platform asks the store for the bundle before it calls a worker, so an outage of the store does not use up attempts. A worker
cannot claim an outage itself, because a bundle that took it over could then keep its scan going for ever.

The third attempt that is used up ends the scan with "We could not scan this file" and an alert.

## Trust

- **The worker's answer is untrusted**, because the worker opened a hostile file. Before the platform signs a link, it checks the number
  of files, their sizes, their total, and every path. It cuts long texts and long lists of findings.
- **Links fix key, size and hash.** A worker cannot store anything it did not announce, or reach another version.
- **The worker never calls the platform**, and the platform is the only caller. Network rules enforce both directions, as for the Game Host
  (`orchestration-gamehost-protocol.md`, *Security*).

## Sizes

Messages may be up to 32 MB. A bundle has at most 20 000 files, and a signed link is under 1 KB.
