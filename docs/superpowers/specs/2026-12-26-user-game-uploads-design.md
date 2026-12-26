# User game uploads: design

- **Status:** Approved by the owner on 2026-12-26. Nothing is built. Plan:
  [2026-12-26-user-game-uploads.md](../plans/2026-12-26-user-game-uploads.md).
- **Date:** 2026-12-26
- **Becomes:** milestone M23. Its content moves into ADRs, requirements, specs and registry items, and this
  file is deleted.

## 1. Why

Anyone can already write a TurnBase game with the SDK, but only the operator can put one on the platform. This milestone lets
registered users upload their games, without the platform ever having to trust them. The rules are public, and developers can
run the same scan as the platform.

**Goals**

- A user can create a game, upload versions, see what is wrong with them, and ask for a place in the catalogue.
- Every upload is scanned before anybody can play it.
- A harmful game can be stopped in one action, and its owner sanctioned.
- One storage contract covers a laptop, one small server and a cloud provider.

**Not goals:** email verification, payments, automatic judgement of pictures or text, running uploaded code during a scan,
a content delivery network.

**It would be a failure if** a scan result were treated as proof that a game is safe, if a small group could take a popular
game down with false reports, or if a developer were refused without being told which rule and where.

## 2. Constraints

- The gVisor sandbox is the boundary for the backend, and the separate origin with its content policy is the boundary for the
  frontend. The scan is a signal ([ADR-0023](../../decisions/0023-every-game-in-its-own-gvisor-sandbox.md) §9).
- **Uploads are switched on at the end of this milestone**, once the hostile test game passes against the production profile
  running locally and extra security reviews of the whole platform have no open serious finding (owner's decision). This amends
  the same section, which asks for the deployed environment and a reviewer who did not build it. Those reviews are not
  independent, and the ADR will say so. `turnbase.uploads.enabled` stays as an emergency switch.
- Validation never runs uploaded code (`game-development-experience.md` NFR-UPLOAD-002).

## 3. Approaches considered

| Approach | Trade-off | Result |
|---|---|---|
| Scan inside the platform, queue in the database | Least work, but hostile archives are opened beside accounts and logins | Rejected |
| **Separate scan workers, queue in the database** | One more container; isolates the risk and scales by adding workers | **Chosen by the owner** |
| A new gVisor sandbox for each scan | Strongest, but slower and more complex, and scans run no game code | Possible later |

The owner also decided: any registered user may upload once the account is 14 days old; one scan per account per hour; both are
configurable and 0 locally; no table for scans; SeaweedFS replaces MinIO, since it held up; rescans are for popular and rising
games only; users see a status, not a queue position.

## 4. What the user sees

**My games** (a page for registered users; guests do not see it):

```
My games                                             [New game]
---------------------------------------------------------------
Hex Duel        In catalogue    1.2.0 live
                                1.3.0 Waiting for review
Word Chain      Private         1.0.0 live       [Send for review]
Dice Market     Private         0.1.0 Did not pass   [See report]
---------------------------------------------------------------
Next upload possible at 15:42.
```

| Status shown | Meaning |
|---|---|
| Uploading | The browser is sending the bundle |
| Waiting for scan | Uploaded, in the queue |
| Scanning | A worker has it |
| Did not pass | The report lists each rule, the file and how to fix it |
| Live | People can play it: privately, or from the catalogue |
| Waiting for review | It passed the scan and waits for a person |
| Paused | No new rooms, while reports are looked at |
| Taken down | Stopped, with the reason and an "Appeal" button |

- A new game is private: its owner hosts, invited players join. This is today's rule and does not change.
- An update of a catalogue game waits as "Waiting for review" while **the approved version stays live**. Today an update removes
  the game from the catalogue (`game-catalog.md` FR-GAME-014), which punishes maintenance.
- **A room keeps the version it was created with; new rooms use the new one.** The old version stays available until its last
  room closes, then its files are deleted. Two parts are missing today: nothing ever deletes an old version, and a room has no
  maximum life (only an empty lobby is closed, after 30 minutes). So a room gets one: **24 hours from creation**, configurable,
  with a warning in the room 30 minutes before. A game still running then ends without a result.
- A game that no person has reviewed carries the label "Not reviewed" in the room and on its page.
- Every game page has "Report game". A user who is too new or must wait is told the exact date or time.
- Text in the product is plain ASCII.

## 5. Uploading

1. The browser works out the SHA-256 of the bundle and asks for an upload. The platform checks the switch, ownership, account
   age, waiting time, that the account has no other upload in progress, and any sanction.
2. The platform signs a PUT for `incoming/{uploadId}`. The signature fixes the **size, the hash and no overwriting**. The trial
   in section 10 showed that the store itself refuses anything else.
3. The browser uploads straight to storage. On the single server this goes through an upload address of its own that accepts
   only `PUT` under `incoming/`; with a cloud provider it goes to the provider. The signing address becomes a setting separate
   from the internal one, because today's signed URLs name a host that only exists inside the Compose network.
4. The browser confirms, and the version becomes `QUEUED`.

| Setting | Default | Local |
|---|---|---|
| Minimum account age | 14 days | 0 |
| Wait between scans, per account | 1 hour | 0 |
| Uploads in progress, per account | 1 | 1 |
| Games per account | 10 | 10 |
| Bundle size / unpacked size, for user uploads | 64 MB / 256 MB | same |

The wait starts when the user **requests** the scan by confirming the upload, whatever the result. A retry of the same upload does not start
it again, and neither does a rescan of ours or a transfer that broke before the scan. The 7 Wonders Duel bundle is 0.36 MB, so
64 MB leaves ample room for pictures and sound; the present 256 MB would cost each worker over 1 GB of memory.

## 6. The scan queue and its workers

Changed by the owner on 2026-12-27: scans have a table, workers are stateless, and the hour counts from the request.

**One table, `game_scan`, with one row per scan.** It is the queue and the history.

| Column | Purpose |
|---|---|
| `scan_id`, `version_id` | Which version is scanned |
| `reason` | `UPLOAD` or `RESCAN` |
| `status` | `QUEUED`, `RUNNING`, `PASSED`, `FAILED` |
| `queued_at` | Order of the queue |
| `attempts` | Ends a scan whose bundle keeps crashing workers |
| `claimed_by`, `claimed_until` | The lease of the platform instance that handles the scan |
| `finished_at`, `rules_version`, `report` | The result, with the version of the rules it used |

A live version can so be scanned again without leaving its own state. Elsewhere there are two new columns:
`game_version.backend_sha256` (fingerprint of the scanned JAR, section 11) and `app_user.last_upload_scan_at`, the one timestamp
the hour is checked against. It is read and written only when the user requests a scan.

- New version statuses: `QUEUED` (before `PROCESSING`) and `READY` (passed, waiting for review while an older version is live).
- The code reaches the queue through one interface, `ScanQueue`. PostgreSQL implements it: the state of a version and its place in the
  queue are saved in one transaction, which a separate broker cannot offer.
- A platform instance takes the oldest row with `FOR UPDATE SKIP LOCKED` in a short transaction, and renews its lease while the worker is
  busy. The final write checks the lease, so a slow instance cannot overwrite a newer result
  ([why a lock alone is not enough](https://ghassan.de/en/articles/postgres-job-queue-leases)).
- A lost worker or an expired lease returns the row to the queue. After 3 attempts the scan fails with "We could not scan this file" and
  raises an alert. The hour still counts, or a bundle built to crash workers could be sent without limit.
- A worker that is merely busy or not reachable does not use up an attempt.
- One upload in progress per account keeps the queue fair without a priority system.

**The worker is a stateless checker with a repository of its own, `turnbase-scan-worker`.** It knows no database, no accounts and no
queue. The platform calls it over gRPC (`scanworker.proto`), and it never calls the platform:

1. The platform opens one call per scan and sends a link to the bundle, the limits and the facts only it knows. A free worker answers
   "accepted"; a busy one refuses at once.
2. The worker downloads the bundle, runs `BundleCheck` and returns the report, the manifest and the list of files to publish, each with size
   and hash.
3. The platform decides, and signs one upload link per file. Each link fixes key, size and hash and expires soon.
4. In the same call the worker stores exactly those files and says so.

A connection that breaks after "accepted" is a crash and uses up an attempt; one that breaks before does not. A worker ends itself when a
scan takes too long, so a bundle that hangs the check looks like a crash too.

The worker runs with a bounded heap, a read-only disk apart from one size-limited temporary directory, no Linux capabilities, and
no route to the internet. It holds **no storage key, database password, login key or admin password**. The platform never opens an
uploaded archive, and treats every answer of a worker as untrusted: sizes, counts and paths are checked again before a link is signed.

If a worker is taken over by a crafted archive, it could report a wrong result for the versions it is handed. It could not reach the files
or data of any other game or put a game in the catalogue, which needs a person, and the sandbox still contains whatever runs.

Metrics: queue length, age of the oldest entry, scan time, results by rule, crashes. An alert fires when the oldest entry waits
over 15 minutes.

## 7. What the scan checks

The scan is part of the SDK's bundle validator. The platform and the developer use the same code and the same rule file:

```
java -jar turnbase-check.jar my-game.zip
FAIL    TB-BE-001  backend/game.jar  com.example.Net.load() uses java.net.Socket
                   Games have no network. Remove the call. Details: <link>
FAIL    TB-FE-004  frontend/main.js  is minified
                   Reviewers must be able to read the code. Build without minifying.
Result: did not pass (2 to fix). Rules version 1.
```

Each rule has a number, a reason, an example and a result: **FAIL** (certain, blocks the upload), **REVIEW** (shown to the
developer and the reviewer) or **INFO**. A rule may be FAIL only if it cannot hit an honest game by accident. A broad list of
"sensitive" calls is very noisy: one npm scanner in
[a large comparison](https://arxiv.org/html/2603.27549) raised about 71 false hits for each real one.

**Existing checks stay:** archive safety, manifest, Java version, entry class, SDK classes not bundled, state that can be saved.

**Backend: an allowlist of Java packages, checked in the bytecode**

| Rule | Result |
|---|---|
| Only `java.lang` (without the exceptions below), `java.util`, `java.util.function`, `java.util.stream`, `java.util.regex`, `java.math`, `java.time`, `java.text`, `java.nio.charset`, the SDK, Jackson annotations, and the game's own classes | FAIL |
| In `java.lang`: no `Runtime`, `Process*`, `Thread*`, `ClassLoader`, `Module*`, `Class.forName`, `System.exit`, `System.load*`, environment or properties | FAIL |
| `invokedynamic` only through the compiler's own `LambdaMetafactory`, `StringConcatFactory`, `ObjectMethods` and `SwitchBootstraps`. Their arguments are checked like ordinary calls | FAIL |
| No native methods, agents, nested JARs or class files outside a package | FAIL |
| In `java.util`: no `Timer`, `ServiceLoader` or `ResourceBundle`, which start threads or load classes | FAIL |
| Random numbers without the seed the SDK gives (`InitContext.seed()`), or any reading of the clock | REVIEW |

This was checked against both official games on 2026-12-26. They use only `java.lang`, `java.util`, `java.util.function` and
`java.util.stream`, plus the compiler's calls in `java.lang.invoke` and `java.lang.runtime`. An allowlist is chosen because
reflection and method handles can [hide the real target of a call](https://arxiv.org/abs/2210.03998); forbidding both makes the
remaining code readable to the scan. Annotations or packages missing from the list are added by a public change to the rule file.

**Frontend: the browser enforces, the scan explains**

| Rule | Result |
|---|---|
| Outside addresses in network calls, scripts, styles or frames (namespace addresses such as `www.w3.org` are allowed) | FAIL when it is a script or a frame, else REVIEW |
| `eval`, `new Function`, text passed to `setTimeout` | REVIEW |
| Service workers, `RTCPeerConnection`, cookies | REVIEW |
| WebAssembly. A reviewer cannot read it, but the platform supports it on purpose for game engines (`game-asset-serving.md`) | REVIEW |
| Code that hides its logic: encoded string tables, control-flow flattening, very high entropy | REVIEW |
| Minified code, measured by a published formula (line length and name length) | FAIL |
| Known miner names or code | REVIEW |

Most of these are REVIEW because ordinary libraries trigger them honestly, and the content policy already blocks the harmful
ones. **Minifying is not allowed.** This is stricter than the Chrome Web Store, which
[forbids hidden logic but allows minifying](https://developer.chrome.com/docs/webstore/program-policies/policies). A source map would
not be enough, because nothing proves that it matches the code. The price is small: 7 Wonders Duel grows from 369 KB to 814 KB, or
from 109 KB to 157 KB compressed. The rule helps reviewers and does not make code safe: readable code can still mislead.
A library that ships only a minified file fails too; the message names the file and asks for the library's readable build. Both
official games minify today and must stop; the SDK's guide shows the build setting.

**Files and declarations**

| Rule | Result |
|---|---|
| Only listed file types, with content that matches the extension; no hidden files or executables | FAIL |
| The manifest declares an age rating, content warnings, a licence, and credits for third-party assets | FAIL when missing |
| Library with a published vulnerability, from a list shipped with the rules, when the bundle names its libraries | REVIEW |
| Differences from the last approved version: new packages, addresses, file types | INFO, shown to the reviewer |

The last row matters for updates of games people already trust. Comparing versions is
[a proven, low-noise way](https://www.plai.ifi.lmu.de/publications/scored23-diff-codeql.pdf) to find a harmful update.

**What no scan can decide** goes to a reviewer or to reports: impersonation, stolen assets, hateful, sexual or illegal content,
mining, ads, tracking, asking for passwords or payments. The published guidelines list all of these.

## 8. Reports, pausing and sanctions

### 8.1 Reports

A player picks a reason and may add text. Reports count only from registered accounts that are at least 14 days old (0 locally)
and **have played that game**. One player has one open report per game. The owner never sees who reported.

### 8.2 When reports pause a game automatically

No source gives a correct number, so this is a starting point to tune. A plain count fails because five false reports would
stop a game with ten thousand players. A plain percentage fails because one report would stop a game with five players.
**Both conditions must hold:**

1. The weights of the different reporters add up to at least **5**.
2. We are 95 % confident that at least **5 %** of the people who played in the last 30 days reported it (the lower bound of the
   Wilson interval, which is cautious with small numbers). Reporters whose weight is 0 are left out.

| Players in 30 days | Reporters needed |
|---|---|
| 10 to 20 | 5 |
| 50 | 6 |
| 100 | 10 |
| 1,000 | 64 |
| 10,000 | 543 |

- **Weight.** A reporter starts at 1. Reports that reviewers uphold raise it, to at most 2; false ones lower it, to 0. Discourse
  hides posts [on a similar score](https://meta.discourse.org/t/managing-user-reputation-and-flag-priorities/123464), from trust and past accuracy.
- **A pause is mild.** The game leaves the catalogue and no new rooms open, but running rooms finish. Only a person can take a game
  down.
- **A campaign works once at most.** When a reviewer dismisses the reports, that version cannot be paused automatically for 30
  days. A new version loses this protection.
- **Large games are not left alone.** The first report opens a case for a person. "Security" and "illegal content" go to the
  top and raise an alert at once, whatever the numbers.
- **A sudden burst**, or many reporters who share a friend group or are new to the game, is shown to the reviewer as a warning
  sign and never decides anything.

On a server for friends, five weighted reports will rarely come together. There the administrator acts on single reports.

### 8.3 What an administrator can do

| Action | Effect |
|---|---|
| Pause / resume | As above |
| Take down a version or a game | No new rooms, running rooms end at once with a clear message, files are no longer served |
| Block uploads | For a period or for good; existing games stay |
| Ban an account | Signs the user out, closes their rooms, takes down their games unless told otherwise |

Every action needs a reason, is written to an append-only log, and tells the owner which rule applied and what was decided.
Each can be appealed once from "My games". Suggested steps for honest mistakes: a note, a takedown, an upload block; malware
goes straight to a ban. The platform refuses a disabled version when a room is created, when it starts, and when files are
requested.

EU law probably wants two of these things even from a small host: a way to report illegal content and
[a stated reason for each restriction](https://pitch.law/academy/dsa-brand-protection-notice-and-action-trusted-flaggers). This is
not legal advice; check it before opening to the public.

### 8.4 New data

- `game_play`: one row per player and game, with the first and last time they played, written when a game starts. It answers "has this
  reporter played it", "how many people played lately" and "is it growing". The history table cannot, because it records only
  finished games. Rows go when the account is deleted.
- `game_report`: the reports. `moderation_action`: the log of decisions, reasons and appeals.
- `app_user`: banned, upload block until, reviewer. `game_version` and `game`: disabled, with the action that did it.

## 9. Rescans

There is no general rescan. A version becomes due when its game is **popular** or **rising**, and the last scan was over 30 days
ago or used older rules:

| Setting | Default |
|---|---|
| Popular | Among the 20 games with the most players in 30 days |
| Rising | At least 10 new players in 7 days, and twice as many as in the 7 days before |
| Least time between rescans | 30 days |
| Most rescans per day | 5 |

- Due games are found by a query over `game_play` and the last row in `game_scan`, so nothing extra is stored.
- Rescans use the same worker image in a **pool of its own**, so neither kind of scan delays the other. On the small server one
  worker does both and takes one rescan after every four uploads.
- A failed rescan opens a case for a person. The game keeps running, because the usual cause is a new rule and not a changed game.
  A rule can be marked "stop at once" for a real emergency.
- The settings are ordinary configuration. A Grafana panel shows how many games each one would select, so changes can be judged first.

App stores work alike: Chrome [re-reviews published items](https://developer.chrome.com/docs/webstore/review-process) from time to
time, and after user reports.

## 10. Storage

**The S3 API is the abstraction.** `ArtifactStore` stays the only code that knows it. Locally and on the single server the store
is SeaweedFS; in the cloud it is the provider's service. MinIO's
[community edition was archived in 2026](https://stormdevelopments.ca/blog/minio-s-community-edition-is-archived-what-still-runs-in-2026/),
and we run a community fork of it.

A trial on 2026-12-26 with the platform's AWS SDK (2.54.13) passed on SeaweedFS 4.59: signed uploads with fixed size, hash,
expiry and no overwriting; per-bucket browser rules; keys limited to a prefix. The MinIO fork does not support per-bucket
browser rules and by default allowed any site. SeaweedFS is heavier: 790 MB against 461 MB of memory after a 256 MB upload.

| Area | Written by | Read by |
|---|---|---|
| `incoming/` | the browser, by signed URL | scan worker, by signed URL |
| `published/` (frontend files) | scan worker, by signed URL | platform |
| `artifacts/` (backend JAR) | scan worker, by signed URL | Game Host |
| `accepted/` (the bundle as uploaded, for rescans) | platform, copied inside the store | scan worker, by signed URL |

The platform signs the links, so its key can write these areas. The Game Host's key reads `artifacts/` only, the backup's key only reads, and
the scan worker has none. Cleanup belongs to the platform. Uploads left in `incoming/` are deleted after a day; an accepted
bundle stays as long as its version does, because a rescan needs the original.

More checks the same day, with 512 MB of memory: ready in about 3 seconds, data intact after a hard kill, a 256 MB upload
without running out of memory. On a full disk uploads fail with an error and older files stay readable. Four things need care:

- Its internal services have no password. They are bound to the container itself; only the S3 port, and an administration port that
  refuses callers without a signing key, stay reachable.
- It sends usage statistics to its makers unless told not to. This is switched off.
- Deleting a file frees the disk only after a clean-up run, so the store stops accepting uploads before the disk is full.
- Setting up a local stack again needs either a fresh start or a copy of the old files, because the storage format differs.

**Before MinIO is removed**, a contract test must pass on SeaweedFS, including a restart, a full disk and a 512 MB memory
limit. The same test runs against any cloud provider before it is used. The backup store is a separate decision, since it
depends on locks that stop the server from deleting backups; it stays as it is until that is tested.

## 11. Serving games

- **Frontend:** as today, one origin per game on a separate domain, a strict content policy, and versioned files the browser may keep.
  The bundle's frontend directory is named in the manifest and only that is published, instead of everything except a deny list.
  Files are streamed instead of being held whole in memory.
- **Backend:** never served. The Game Host reads the JAR with its own key and compares it with `backend_sha256`, which the
  platform sends with the start request (a new field in `gamehost.proto`). A mismatch refuses the start and raises an alert.
  The game ID and version say *which* file to fetch, not what is in it. The hash catches a file that was changed or damaged in
  storage after the scan, for example with a stolen storage key. It does not help against somebody who can also change the
  database, and it does not cover frontend files, which stay confined by the browser.

## 12. Administration page

A small separate page for the review queue, reports, games, users and the log. It amends `admin-tooling.md` FR-ADM-003, which
says there is none. Grafana stays the place for metrics and links to it.

- Served on a loopback address only, reached through an SSH tunnel, never part of the public site.
- Uses the existing admin API and credential. Requests must carry a custom header and the right origin, since a browser sends Basic
  credentials by itself and another site could otherwise use them.
- Everything a developer wrote is shown as plain text.
- To play a game under review, an administrator marks an ordinary account as a reviewer. It can host submitted versions.

## 13. Order of work

1. Storage: contract test, SeaweedFS, separate keys, separate signing address.
2. Decisions and specifications: ADRs, amended requirements, published guidelines.
3. Rules in the SDK, with the command and its rule file. Both official games must pass; the hostile test game must not.
4. Scan workers and the queue; official games go through them too.
5. Pinning by hash, disabling at once, streaming, the manifest's frontend directory, maximum room life, deleting old versions.
6. Creating, editing, delisting and deleting games; limits; send for review.
7. "My games" and the upload page.
8. Reports, `game_play`, automatic pause.
9. Sanctions, log and appeals.
10. Administration page.
11. Rescans.
12. Alerts, dashboard, runbook, and an abuse drill: a crashing bundle, a flood of uploads, a false-report campaign.
13. The hostile test game against the production profile, the security reviews, fixes, then uploads on.

Items 1 and 3 do not depend on the others. Reports and sanctions (8 to 10) must be finished before uploads open to anyone.

## 14. Left to the builder

The JavaScript parser (it must read both official frontends and fail safely), screen details within the existing design
system, table and column types, exact alert limits, and the wording of rules.
