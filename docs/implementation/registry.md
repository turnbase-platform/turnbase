# Implementation Registry — Work Items

Conventions, status vocabulary, the milestone map and the meaning of each field live in
[INDEX.md](INDEX.md). Read that first.

Every item below carries:

- **Repo** — which submodule the work lands in.
- **Depends on** — items that must be `DONE` first.
- **Read first** — the minimum document set that fully determines the item. *An implementation agent
  should not need to read anything outside this list.* If it does, that is a defect in this registry;
  record it.
- **Satisfies** — the requirement IDs the item implements, document-qualified per the rule in
  [`../specs/INDEX.md`](../specs/INDEX.md).
- **Done when** — checkable without judgement.
- **Gate** — present only when a finding is open against the item. No item is gated today.
- **Remaining** — present only while an item is `PARTIAL` (or being continued): what its *Done when*
  clause still lacks. See INDEX.md *Partly done items*.

Paths in *Read first* are relative to the repository root. Closed milestones (M0–M21) are in [`archive/`](archive/); see [INDEX.md](INDEX.md) *Archive*.

**[`conventions.md`](conventions.md) applies to every item and is not repeated in read-lists.**
Package layout, Spotless, test suffixes, JaCoCo, branch and commit format, and cross-repo version
pinning are settled there. Items name it only where they are the item that *establishes* it.

---

## Closed milestones

Every item of these is `DONE` (or `CANCELLED`). Their sections and register rows live in [`archive/`](archive/), verbatim; a session does not read them unless an item's read-list names one.

| Milestone | Items | Archive |
|---|---|---|
| M0 — Bootstrap | 12 | [`archive/M0-bootstrap.md`](archive/M0-bootstrap.md) |
| M1 — Accounts and sessions | 11 | [`archive/M1-accounts-and-sessions.md`](archive/M1-accounts-and-sessions.md) |
| M2 — Rooms and realtime | 12 | [`archive/M2-rooms-and-realtime.md`](archive/M2-rooms-and-realtime.md) |
| M3 — Game execution | 13 | [`archive/M3-game-execution.md`](archive/M3-game-execution.md) |
| M4 — Catalog and upload | 5 | [`archive/M4-catalog-and-upload.md`](archive/M4-catalog-and-upload.md) |
| M5 — History, statistics, notifications | 4 | [`archive/M5-history-statistics-notifications.md`](archive/M5-history-statistics-notifications.md) |
| M6 — Platform frontend | 7 | [`archive/M6-platform-frontend.md`](archive/M6-platform-frontend.md) |
| M7 — MVP review remediation | 13 | [`archive/M7-mvp-review-remediation.md`](archive/M7-mvp-review-remediation.md) |
| M8 — Regression review remediation and MVP view completeness | 18 | [`archive/M8-regression-review-remediation-and-mvp-vi.md`](archive/M8-regression-review-remediation-and-mvp-vi.md) |
| M9 — MVP completeness audit remediation | 11 | [`archive/M9-mvp-completeness-audit-remediation.md`](archive/M9-mvp-completeness-audit-remediation.md) |
| M10 — E2E & security audit remediation | 24 | [`archive/M10-e2e-security-audit-remediation.md`](archive/M10-e2e-security-audit-remediation.md) |
| M11 — Spring Boot 4 migration | 8 | [`archive/M11-spring-boot-4-migration.md`](archive/M11-spring-boot-4-migration.md) |
| M12 — TurnBase visual identity | 11 | [`archive/M12-turnbase-visual-identity.md`](archive/M12-turnbase-visual-identity.md) |
| M13 — Prototype fidelity | 8 | [`archive/M13-prototype-fidelity.md`](archive/M13-prototype-fidelity.md) |
| M14 — Game start resilience | 3 | [`archive/M14-game-start-resilience.md`](archive/M14-game-start-resilience.md) |
| M15 — Load and scalability testing, Phase A | 13 | [`archive/M15-load-and-scalability-testing-phase-a.md`](archive/M15-load-and-scalability-testing-phase-a.md) |
| M16 — Pre-Phase-B fixes | 15 | [`archive/M16-pre-phase-b-fixes.md`](archive/M16-pre-phase-b-fixes.md) |
| M17 — Database capacity | 5 | [`archive/M17-database-capacity.md`](archive/M17-database-capacity.md) |
| M18 — Load testing Phase B: capacity and autoscaling | 17 | [`archive/M18-load-testing-phase-b-capacity-and-autosc.md`](archive/M18-load-testing-phase-b-capacity-and-autosc.md) |
| M19 — The immersive game room | 1 | [`archive/M19-the-immersive-game-room.md`](archive/M19-the-immersive-game-room.md) |
| M20 — Refinement | 22 | [`archive/M20-refinement.md`](archive/M20-refinement.md) |
| M21 — Public release | 12 | [`archive/M21-public-release.md`](archive/M21-public-release.md) |

---

## Register

| ID | Item | Repo | Depends on | Status |
|---|---|---|---|---|
| `IMP-M22-01` | ADR-0023 accepted, the corpus follows it | `turnbase` | — | DONE |
| `IMP-M22-02` | The gVisor sandbox runtime merged, Espresso still the default | `turnbase-game-host`, `turnbase-platform` | `IMP-M22-01` | DONE |
| `IMP-M22-03` | Fewer launcher privileges | `turnbase-game-host`, `turnbase-platform` | `IMP-M22-02` | DONE |
| `IMP-M22-04` | A shorter handler limit, and a bound on threads slow games hold | `turnbase-game-host`, `turnbase` | `IMP-M22-02` | DONE |
| `IMP-M22-05` | The sandbox on separate machines, measured | `turnbase-platform`, `turnbase-game-host` | `IMP-M22-07` | READY |
| `IMP-M22-06` | gVisor's own metrics and runtime monitoring | `turnbase-game-host`, `turnbase-platform` | `IMP-M22-02` | DONE |
| `IMP-M22-07` | The sandbox is the default, Espresso is removed | `turnbase-game-host`, `turnbase-platform`, `turnbase` | `IMP-M22-03`, `IMP-M22-04` | DONE |
| `IMP-M22-08` | An independent security review | `turnbase` | `IMP-M22-05`, `IMP-M22-06`, `IMP-M22-09`, `IMP-M22-10` | READY |
| `IMP-M22-09` | A bound on platform threads hanging games hold | `turnbase-platform`, `turnbase` | `IMP-M22-04` | DONE |
| `IMP-M22-10` | A room whose start hangs holds no socket threads | `turnbase-platform`, `turnbase` | `IMP-M22-09` | DONE |
| `IMP-M22-11` | A `player_left` is never overtaken by an action | `turnbase-platform`, `turnbase-game-host`, `turnbase-common`, `turnbase` | `IMP-M22-09` | DONE |
| `IMP-M22-12` | The chart and the images fit a hosted environment | `turnbase-platform`, `turnbase-game-host`, `turnbase-frontend`, `turnbase` | `IMP-M22-07` | DONE |
| `IMP-M22-13` | OpenTofu templates for one server, checked and never applied | `turnbase-platform`, `turnbase` | `IMP-M22-12` | DONE |
| `IMP-M22-14` | No game is lost with a Game Host or a Platform instance | `turnbase-platform`, `turnbase-frontend`, `turnbase` | `IMP-M22-11` | DONE |
| `IMP-M22-15` | A lobby that stands still and shows how a start is going | `turnbase-platform`, `turnbase-frontend`, both games, `turnbase` | `IMP-M22-10` | DONE |
| `IMP-M22-16` | When something breaks, an alert says so and a page says what to do | `turnbase-platform`, `turnbase` | `IMP-M22-15` | DONE |
| `IMP-M22-17` | PostgreSQL and Redis are watched, and one screen shows where it breaks | `turnbase-platform`, `turnbase` | `IMP-M22-16` | DONE |
| `IMP-M22-18` | An outage of PostgreSQL or Redis ends by itself, and is said in seconds | `turnbase-platform`, `turnbase-game-host`, `turnbase-frontend`, `turnbase` | `IMP-M22-17` | DONE |
| `IMP-M22-19` | Failure drills anyone can repeat | `turnbase` | `IMP-M22-18` | DONE |
| `IMP-M22-20` | The server's data is backed up all the time, where the server cannot delete or read it | `turnbase-platform`, `turnbase` | `IMP-M22-19` | DONE |
| `IMP-M22-21` | A restore that is tested for every change | `turnbase-platform`, `turnbase` | `IMP-M22-20` | DONE |
| `IMP-M22-22` | Creating and joining a room holds the database for a shorter time | `turnbase-platform`, `turnbase` | `IMP-M22-21` | DONE |
| `IMP-M22-23` | The connection pool measured again, and the later steps decided | `turnbase` | `IMP-M22-22` | DONE |
| `IMP-M22-24` | Reliability, its limits and what went wrong, told in the repository | `turnbase`, READMEs of `turnbase-platform`, `turnbase-game-host`, `turnbase-common`, `turnbase-sdk` | `IMP-M22-23` | DONE |
| `IMP-M23-01` | Decisions, requirements and the register | `turnbase` | — | DONE |
| `IMP-M23-02` | Storage: SeaweedFS, a contract, a key per service | `turnbase-platform`, `turnbase-game-host`, `turnbase` | `IMP-M23-01` | DONE |
| `IMP-M23-03` | The scan rules and `turnbase-check.jar` | `turnbase-sdk`, both games, `turnbase` | `IMP-M23-01` | DONE |
| `IMP-M23-04` | Scan workers and the queue | `turnbase-common`, `turnbase-scan-worker`, `turnbase-platform`, `turnbase` | `IMP-M23-02`, `IMP-M23-03` | WIP (2026-12-27) |
| `IMP-M23-05` | What a room runs: hash, disabling, streaming, room life, old versions | `turnbase-common`, `turnbase-platform`, `turnbase-game-host`, `turnbase` | `IMP-M23-04` | READY |
| `IMP-M23-06` | Creating and managing games, and the limits | `turnbase-platform`, `turnbase` | `IMP-M23-04` | READY |
| `IMP-M23-07` | "My games" and the upload page | `turnbase-frontend`, `turnbase` | `IMP-M23-06` | READY |
| `IMP-M23-08` | Reports, player counts, automatic pause | `turnbase-platform`, `turnbase-frontend`, `turnbase` | `IMP-M23-05`, `IMP-M23-06` | READY |
| `IMP-M23-09` | Sanctions, the log and appeals | `turnbase-platform`, `turnbase-frontend`, `turnbase` | `IMP-M23-08` | READY |
| `IMP-M23-10` | The administration page | `turnbase-platform`, `turnbase-frontend`, `turnbase` | `IMP-M23-09` | READY |
| `IMP-M23-11` | Rescans of popular and rising games | `turnbase-platform`, `turnbase` | `IMP-M23-08` | READY |
| `IMP-M23-12` | Alerts, a dashboard, a runbook and an abuse drill | `turnbase-platform`, `turnbase` | `IMP-M23-09`, `IMP-M23-11` | READY |
| `IMP-M23-13` | The hostile game, the security reviews, uploads on | all | `IMP-M23-01` to `IMP-M23-12`, `IMP-M23-14` | READY |
| `IMP-M23-14` | When the SDK or the rules change | `turnbase-sdk`, `turnbase-platform`, `turnbase` | `IMP-M23-04` | READY |

**M22 is only partly planned.** `IMP-M22-01…11` are its game-sandbox part (ADR-0023). `IMP-M22-12` and `IMP-M22-13` prepare the cloud deployment (ADR-0021, ADR-0024). `IMP-M22-14` closes a load-test finding. `IMP-M22-15` is the owner's request about the lobby. `IMP-M22-16` and `IMP-M22-17` are the first step ("see it") of the resilience programme the owner approved on 2026-12-24; `IMP-M22-18` and `IMP-M22-19` are the second ("break it"); `IMP-M22-20` and `IMP-M22-21` are the third ("restore it"); `IMP-M22-22` and `IMP-M22-23` are the fourth ("scale it"); `IMP-M22-24` is the fifth and last ("show it"). **The owner postponed the deployment itself on 2026-12-23**: nothing is ordered, and the items that would build it are not registered. `IMP-M22-05` therefore cannot start, although its dependencies are done, and `IMP-M22-08` waits for it.

**282 live items.** `IMP-M23-14` was added 2026-12-27: what happens to uploaded games when the SDK or the rules change. `IMP-M23-01…13` were added 2026-12-26 by [ADR-0027](../decisions/0027-user-game-uploads.md) and [ADR-0028](../decisions/0028-seaweedfs-behind-the-s3-contract.md): games uploaded by users. `IMP-M22-24` was added 2026-12-26, the last step of the resilience programme. `IMP-M22-22` and `IMP-M22-23` were added 2026-12-26, the fourth step, by [ADR-0026](../decisions/0026-scaling-the-database-in-steps.md). `IMP-M22-20` and `IMP-M22-21` were added 2026-12-25, the third step, by [ADR-0025](../decisions/0025-continuous-encrypted-backups.md). `IMP-M22-18` and `IMP-M22-19` were added 2026-12-24, the second step. `IMP-M22-16` and `IMP-M22-17` were added 2026-12-24, the first step of the resilience programme. `IMP-M22-15` was added 2026-12-24 at the owner's request. `IMP-M22-14` was added 2026-12-23 from a load-test finding of `IMP-M18-17`, picked by the owner. `IMP-M22-13` was added 2026-12-23 by [ADR-0024](../decisions/0024-single-server-on-ovhcloud.md). `IMP-M22-12` was added 2026-12-23 from a reading of the chart against what a hosted environment needs. `IMP-M22-11` was added 2026-12-22 while the requirement on action durability was changed. `IMP-M22-10` was added 2026-12-22 from a finding of `IMP-M22-09`. `IMP-M22-09` was added 2026-12-22 from a finding of `IMP-M22-04`. `IMP-M22-01…08` were added 2026-12-22 by [ADR-0023](../decisions/0023-every-game-in-its-own-gvisor-sandbox.md): every game untrusted and in a gVisor sandbox of its own; see the M22 section. `IMP-M21-01…12` were added 2026-11-07 for the public release: licence and licence audit, a privacy and secrets gate, public coordinates and distribution on GitHub, release workflows, the landing page and the engineering story, READMEs and settings, 7WD's decision, the flip, consumers on `0.1.0` and an outside check; see [`archive/M21-public-release.md`](archive/M21-public-release.md). `IMP-M20-01…22` were added 2026-11-04 from the refinement spike ([`../reviews/2026-11-04-refinement-spike/INDEX.md`](../reviews/2026-11-04-refinement-spike/INDEX.md)): the files a session reads first, checked code maps and references, an honest and cheaper build, code and architecture debt, manifest credits; see [`archive/M20-refinement.md`](archive/M20-refinement.md). `IMP-M19-01` (the immersive game room) was added 2026-10-27. `IMP-M18-01…17` were added 2026-10-24 by the Phase B design round ([`load-testing-phase-b.md`](../specs/deployment/load-testing-phase-b.md)): spec groundwork (`01`), capacity on one node with the cores reallocated to PostgreSQL (`02…07`), the Platform scaling out with room affinity and a two-replica minimum (`08…10`), the Game Host spreading, `OQ-5` by measurement and KEDA autoscaling (`11…13`), and the harness and runs (`14…17`); see the M18 section. `IMP-M17-01…05` were added 2026-10-22 from the M16 re-verification, in which the database was the first thing to break (`platform-operations.md` FR-DBQ-*, NFR-DBQ-*): the sweep re-read (`01`), history-independent game-path queries (`02`), an explicit pool size (`03`), the pool size measured (`04`) and the re-verification runs (`05`); see the M17 section. `IMP-M16-01…15` were added 2026-10-19 from the 18 findings of Phase A ([`load-testing.md`](../specs/deployment/load-testing.md) §13): the harness and record corrections (`01`), the Game Host wedge and boot fixes (`02…06`), the platform's room ownership, Redis keys, scans and threads (`07…10`), the subscribe race and the 300 s stall (`11`, `12`), the CPU profile (`13`) and the two re-verification runs (`14`, `15`); see the M16 section. `IMP-M15-01…13` were added 2026-10-18 by the load-testing design ([`load-testing.md`](../specs/deployment/load-testing.md)): the spec groundwork and the four fixes the chart and the platform need before anything can be measured (`01…06`), the k6 harness and its scenarios (`07…10`), and the baseline runs, split into three run items so that none outlasts a session (`11…13`); see the M15 section. `IMP-M14-01…03` were added 2026-10-17 by ADR-0018: a game start that survives a cold, restarting or wedged Game Host and shows its progress; see the M14 section. `IMP-M13-01…08` were added 2026-10-12 after the owner reviewed the running M12 build and found it did not match the approved prototype: see the M13 section. `IMP-M12-01…11` were added 2026-10-11 by [ADR-0017](../decisions/0017-turnbase-visual-identity.md): the approved prototype look replaces the stock Astryx theme across every view while the services, reducers and sockets stay as they are (see the M12 section). Before them, 137 live items. `IMP-M11-01…08` were added 2026-10-10 by [ADR-0016](../decisions/0016-spring-boot-4-migration.md), closing `IMP-GATE-97`: both Spring Boot services move to Boot 4.1.1 because two CRITICAL `spring-webmvc` CVEs have no fix on the 3.5 line. **M11 runs before M10** — every `IMP-M10-*` item depends on `IMP-M11-08` — and its items are judged locally with CI not awaited (see the M11 section). `IMP-M10-01…24` were added 2026-10-10 from the
[E2E & security audit](../reviews/2026-10-10-e2e-security-audit/INDEX.md) (`AUD-01…24`), the first
black-box run of the full stack after the build plan reached 105: two Critical cross-user breaches
(`IMP-M10-01` the ownerless-upload hole closed by `IMP-GATE-96`, `IMP-M10-02` the wildcard-subscribe
queue leak), six High (auth-control bypasses, the public-edge gRPC reachability, the chunked-body
limit, and the cold-start Game Host wedge), seven Medium and nine Low/Info hardening and polish items.
One finding (join-by-code vs. visibility) was reproduced and confirmed **as specified** — no item. `IMP-M9-01…11` were added 2026-10-04 from the [MVP completeness audit](../reviews/2026-10-04-mvp-completeness-audit/INDEX.md) (`CA-01…CA-10`): the invite-friends control and the `owner` filter the MVP still lacks, the reference game's missing outcome, the clipped catalog action, the late forfeit dispatch, the settings gaps, one spec decision, polish, and the suite that pins them. `IMP-M8-01…16` were added 2026-10-03 from the [MVP regression review](../reviews/2026-10-03-mvp-regression-review/INDEX.md): five close its backend and game findings, nine give every MVP view a minimal working UI (the game room is `IMP-M8-10`), and the last two close the client follow-up and re-run the review as a suite. `IMP-M7-01…13` were added 2026-10-01 from the [MVP implementation review](../reviews/2026-10-01-mvp-implementation-review/INDEX.md): the first four close its MR-01 (the room views `IMP-M6-04`/`05` did not build), the rest close MR-02…MR-11 and add the acceptance suite the review was run by hand. IMP-M6-07 is cancelled: IR-23 cut the onboarding wizard from v1, so
`onboarding-wizard.md`'s FR-ONB-* and NFR-ONB-* have no implementing item by design. The heading is
kept below so the number is never reused. `IMP-M3-12` was added 2026-08-22, closing IMP-GATE-05 — see
its section under M3. `IMP-M3-13` was added 2026-09-30, closing IMP-GATE-91 — see its section under M3. `IMP-M1-10` was added 2026-09-06, closing IMP-GATE-26, and `IMP-M1-11` on
2026-09-26, closing IMP-GATE-78 — see their sections under M1.

Statuses are seeded as `READY`. **No item is gated** — the 2026-08-16 audit's 23 blockers are all
closed (see *Readiness gates* at the end for what each fix changed). An item's real status is
whatever its own *Depends on* implies.

---

## M22 — Cloud deployment

Opened 2026-12-22 with its first part, the game sandbox: the owner accepted
[ADR-0023](../decisions/0023-every-game-in-its-own-gvisor-sandbox.md) after a prototype was measured. Every game is
untrusted, official or not. The prototype was first merged beside Espresso; since `IMP-M22-07` the sandbox is the only
runtime. The deployment part (ADR-0021) is not designed yet.

**No public upload opens in this milestone.** `IMP-M22-08` produces the review such a decision needs, not the decision. Since 2026-12-26 milestone M23 opens uploads, after our own reviews ([ADR-0027](../decisions/0027-user-game-uploads.md)).

### IMP-M22-01 — ADR-0023 accepted, the corpus follows it

- **Repo:** `turnbase`. Umbrella-only, nothing to bump.
- **Depends on:** —
- **Read first:** ADR-0023 *Affected documents*
- **Satisfies:** —
- **Done when:** ADR-0023 is `Accepted`; ADR-0001, 0005, 0006, 0018 and 0019 say what it replaces; every document under its
  *Affected documents* describes both runtimes and which one is the default; `docs/specs/game-host/game-sandbox.md`
  exists and is indexed; `check-corpus.py` is clean.

### IMP-M22-02 — The gVisor sandbox runtime merged, Espresso still the default

- **Repo:** `turnbase-game-host`, `turnbase-platform`
- **Depends on:** `IMP-M22-01`
- **Read first:** `docs/specs/game-host/game-sandbox.md`; ADR-0023
- **Satisfies:** `platform-architecture.md` FR-CTX-001…012, FR-SEC-001, FR-SEC-005, FR-OBS-005 (when switched on)
- **Done when:** with `turnbase.gamehost.runtime` unset the Game Host behaves as before and both repositories' suites pass;
  with `sandbox`, `SandboxedGamesIT` passes against real gVisor in CI; CI builds the launcher image and Trivy finds no
  CRITICAL in it; `docker-compose.sandbox.yml` starts the stack in sandbox mode with its alerts and dashboard; both
  refs are bumped.

### IMP-M22-03 — Fewer launcher privileges

The launcher is the one component whose compromise matters, and before this item it ran with six capabilities and with seccomp and
AppArmor off.

- **Repo:** `turnbase-game-host`, `turnbase-platform`
- **Depends on:** `IMP-M22-02`
- **Read first:** `docs/specs/game-host/game-sandbox.md` §4, §11; `turnbase-game-host/sandbox/README.md`
- **Satisfies:** `platform-architecture.md` FR-SEC-005
- **Done when:** the launcher runs under a seccomp profile and an AppArmor profile committed in the repository instead of
  `unconfined`; each capability still granted has a sentence saying what fails without it, found by removing it;
  `SandboxedGamesIT` runs with exactly the privileges compose gives and passes; the image holds only what the launcher
  runs (at the merge Trivy listed 0 CRITICAL and 99 HIGH, most of them in gVisor's containerd shim and checkpoint helper,
  its Go standard library, and Debian's `login`, `mount` and `util-linux`) and what remains is listed with the reason;
  `game-sandbox.md` §4 lists the result.

### IMP-M22-04 — A shorter handler limit, and a bound on threads slow games hold

A handler may take 30 s and holds a Game Host thread for all of it, so a few hostile rooms could occupy the threads that
serve honest ones. Honest moves answer in milliseconds (7 Wonders Duel: 76 ms at most over 67 moves).

- **Repo:** `turnbase-game-host`, `turnbase`
- **Depends on:** `IMP-M22-02`
- **Read first:** `docs/specs/game-host/game-sandbox.md` §6, §7; `docs/specs/game-host/game-host-internals.md` §6.2, §12;
  `docs/requirements/game-contracts.md` NFR-REL-002; `docs/specs/internal-grpc/orchestration-gamehost-protocol.md`
- **Satisfies:** `game-contracts.md` NFR-REL-002 (amended by this item), `platform-architecture.md` FR-CTX-008
- **Done when:** the default handler timeout is about 5 s, amended in the requirement and in every document that repeats 30 s,
  with the platform's gRPC deadline still longer than it; a test with more hanging rooms than the bound shows a move
  in an honest room answered within one second.

### IMP-M22-05 — The sandbox on separate machines, measured

- **Repo:** `turnbase-platform`, `turnbase-game-host`
- **Depends on:** `IMP-M22-07`
- **Read first:** `docs/specs/game-host/game-sandbox.md`; ADR-0021; ADR-0023; `docs/specs/deployment/load-testing.md` §3.4
- **Satisfies:** `platform-architecture.md` FR-CTX-001, FR-SEC-001
- **Environment:** a cloud environment with separate machines. **It does not exist and the owner postponed it (2026-12-23), so do not
  pick this item up.** The templates of `IMP-M22-13` describe one server, which is not enough here. When an item that creates the environment is
  registered, add it to *Depends on*.
- **Done when:** the launcher and its Game Host run on x86-64 machines that run neither the platform nor its databases; it
  is recorded whether the launcher also works inside a microVM of the chosen provider, as a second wall; the start-time, move-time and hostile-game measurements of
  ADR-0023 are repeated there and recorded, with several games exhausting CPU and memory at the same time while honest
  rooms are measured; every start is under 10 s.

### IMP-M22-06 — gVisor's own metrics and runtime monitoring

Today a forbidden call is known from the exit code only: that it happened, not which call.

- **Repo:** `turnbase-game-host`, `turnbase-platform`
- **Depends on:** `IMP-M22-02`
- **Read first:** `docs/specs/game-host/game-sandbox.md` §8; `docs/specs/deployment/observability.md` §5, §6, §7
- **Satisfies:** `platform-architecture.md` FR-OBS-003, FR-OBS-005
- **Done when:** memory and CPU per sandbox are in Prometheus, taken from outside the sandbox; an alert on a forbidden call
  names the call and the game; the launcher still has no network; the sandbox alerts, which today are provisioned in compose only,
  also exist for the Helm deployment.

### IMP-M22-07 — The sandbox is the default, Espresso is removed

Comes before the cloud work (owner, 2026-12-22): Espresso isolates nothing, and waiting for an environment that is not
designed yet would keep the weaker runtime as the default. Games then need an x86-64 machine; an ARM build is not planned.

- **Repo:** `turnbase-game-host`, `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M22-03`, `IMP-M22-04`
- **Read first:** `docs/specs/game-host/game-sandbox.md`; `docs/specs/game-host/game-host-internals.md`;
  `docs/specs/deployment/local-environment.md`; ADR-0018; ADR-0019
- **Satisfies:** `platform-architecture.md` FR-CTX-001…012
- **To settle here:** the platform places up to 100 sessions on a host (`max-sessions-per-host`) while a launcher takes 16 sandboxes
  (`SANDBOX_MAX`). At its cap the host answers `UNAVAILABLE`, for which the platform quarantines it, which would hurt the honest rooms on it.
  The two limits must agree.
- **Done when:** the Game Host starts games in sandboxes with no configuration, in compose, Helm and the e2e suite; CI
  publishes `turnbase-game-sandbox` to GHCR; the Helm chart runs the launcher beside each Game Host, shown by a full game
  and the hostile-game attacks on the local Kubernetes of `local-environment.md`, before anything of Espresso is deleted; the
  Espresso and polyglot dependencies, the guest bridge, the boot watchdog, the warm-up and their settings are gone, and
  the image runs on a stock Java 21; the documents describe one runtime; the e2e suite passes.

### IMP-M22-08 — An independent security review

- **Repo:** `turnbase`. Umbrella-only, nothing to bump.
- **Depends on:** `IMP-M22-05`, `IMP-M22-06`, `IMP-M22-09`, `IMP-M22-10`
- **Read first:** ADR-0023; `docs/specs/game-host/game-sandbox.md`; `docs/specs/manifest/bundle-format.md` §1.1
- **Satisfies:** `platform-architecture.md` FR-SEC-001
- **Done when:** someone who built none of it has reviewed the launcher, the pipe, the reply checks, the Game Host, and side
  channels between sandboxes; the report is under `docs/reviews/`, every finding fixed or registered as an item; the
  owner has what they need to decide on public uploads, and that decision is recorded either way.

### IMP-M22-09 — A bound on platform threads hanging games hold

Found by reading the code during `IMP-M22-04`, then shown by `HangingGamesIT`. The platform waited for the Game Host on the threads that
read every player's socket: `WebSocketConfig.channelExecutor` allows four per processor, and `GameInputService.submitAction` and
`GameSyncService.sync` held one for the whole call. More actions for the same session waited on `submitLocks` and held one
each. The rate limits are per user, so a few players in hanging games could stall everybody's sockets.

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M22-04`
- **Read first:** `docs/specs/game-host/game-sandbox.md` §6; `docs/specs/flows/03-game-turn.md`;
  `docs/specs/internal-grpc/orchestration-gamehost-protocol.md` *Error model*; `docs/specs/api-design/websocket.md`
- **Satisfies:** `platform-architecture.md` FR-CTX-008
- **Done when:** a test with enough actions and resyncs stuck in hanging sessions to fill the inbound threads fails on the code before the
  change, and after it shows another player's action in an honest room, and a chat message, answered within one second;
  actions of one session still reach the Game Host in order; a refused action gets a defined error, specified in the API documents.

### IMP-M22-10 — A room whose start hangs holds no socket threads

Found by reading the code during `IMP-M22-09`. `START_GAME` holds the room lock while the session is created, which
a hanging game can stretch to the whole start. Every other command and chat message in that room then waits for the lock on a socket
thread, up to `RoomEventExecutor.LOCK_TIMEOUT_MS` (2 s), and is refused with `ROOM_UNAVAILABLE_RETRY`. The rate limits are per user, so
the players of a few such rooms could keep the socket threads busy.

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M22-09`
- **Read first:** `docs/specs/game-host/game-sandbox.md` §6; `docs/specs/platform/room-lifecycle.md` §4;
  `docs/specs/api-design/room-websocket.md` *Error codes*
- **Satisfies:** `platform-architecture.md` FR-CTX-008
- **Done when:** a test with enough commands and chat messages in rooms whose start hangs to fill the inbound threads fails on the code
  before the change, and after it shows a move and a chat message in an honest room answered within one second; the order of one
  room's events is unchanged.

### IMP-M22-11 — A `player_left` is never overtaken by an action

Found by reading the code on 2026-12-22, not yet shown by a test. `GameInputOutbox` gives a `player_left` its sequence once and keeps it for
every retry, but does not hold the session's `submitLocks`. If an action is dispatched with a higher sequence before the `player_left` gets
through, for example because its first attempt failed, the Game Host takes the lower sequence for a replay and answers `OK`. The outbox row
is marked dispatched, and the game never learns that the player left.

Built in the Game Host, not with a platform lock: any instance may drain the outbox, so a lock in one of them is not enough, and only the
host knows for certain that a sequence was never applied. It remembers the sequences it jumped over and answers `OUT_OF_RANGE` for them; the
platform sends the input again under a new sequence. This also covers the reverse, an action overtaken by a `player_left`.

- **Repo:** `turnbase-platform`, `turnbase-game-host`, `turnbase-common`, `turnbase`
- **Depends on:** `IMP-M22-09`
- **Read first:** `docs/specs/internal-grpc/orchestration-gamehost-protocol.md` *Idempotency and exactly-once delivery*;
  `docs/specs/platform/data-model.md` §4.2; `docs/specs/game-host/game-host-internals.md` §9
- **Satisfies:** `platform-architecture.md` FR-ROUTE-004
- **Done when:** a test in which an action follows a `player_left` whose first dispatch failed fails on the code before the change,
  and after it shows that the game receives the `player_left` exactly once; the documents say how the order is kept.

### IMP-M22-12 — The chart and the images fit a hosted environment

Found by reading the chart on 2026-12-23. It fitted a developer's machine only: it always started the `local` Spring profile, which
creates users with a public password; always ran its own PostgreSQL, Redis and MinIO; had no HTTPS settings; and took every
password from a values file. The S3 region was fixed, the rate limiter's own Redis client ignored TLS and the user name, and behind an ingress all
users shared one client address. The check on a cluster found one more: the WebSocket handshake was refused behind HTTPS, so no game could be played.

No provider is chosen here, and nothing is deployed: infrastructure code and automated deployment are later items.

- **Repo:** `turnbase-platform`, `turnbase-game-host`, `turnbase-frontend`, `turnbase`
- **Depends on:** `IMP-M22-07`
- **Read first:** `docs/specs/deployment/hosted-environment.md`; `docs/specs/deployment/local-environment.md` §4, §6, §7.7, §7.9;
  `docs/specs/deployment/secrets-and-configuration.md` §2, §4; `docs/specs/api-design/rate-limiting.md` *Client identity*
- **Satisfies:** `platform-operations.md` FR-CRED-001
- **Done when:** the chart rendered from its own defaults asks for the `production` profile, and under that profile no test user exists; it
  renders without any password when existing Secrets and external stores are named, and refuses an `http` origin outside `local`; the pipeline
  checks this; both Redis clients connect to a Redis that accepts only TLS and a named user; the frontend passes on the client address that a trusted
  proxy reports and ignores a forged one; an installation with external PostgreSQL and Redis over TLS starts on a real cluster, and a whole game is
  played on it over HTTPS.

### IMP-M22-13 — OpenTofu templates for one server, checked and never applied

The infrastructure of [ADR-0024](../decisions/0024-single-server-on-ovhcloud.md), as code. The owner asked for templates only: nothing is ordered.

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M22-12`
- **Read first:** ADR-0021; ADR-0024; ADR-0007; `docs/specs/deployment/hosted-environment.md`
- **Satisfies:** `platform-operations.md` FR-CICD-009
- **Done when:** templates in `turnbase-platform/deploy/tofu/` describe one server, the DNS records of two different domains, and a private
  backup bucket whose old objects expire; destroying the server or the bucket is refused; the server's credential cannot delete a
  backup; state and plan files are encrypted, and git ignores them and the filled-in variables; the pipeline checks format, validity and
  tests against a mocked provider without any credentials, and fails when one of these properties is removed.

### IMP-M22-14 — No game is lost with a Game Host or a Platform instance

The failover run of 2026-10-31 lost 4 watched games with a killed Game Host and 1 with a stopped Platform. The owner asked on 2026-12-23 to
find the cause. The fault was on both sides: only an input, never a sync, moved a session off a dead host; every call that found the same host gone
counted as a failure of the game; and a client that reached the wrong Platform instance was refused without being told the right one.

- **Repo:** `turnbase-platform`, `turnbase-frontend`, `turnbase`
- **Depends on:** `IMP-M22-11`
- **Read first:** `loadtest/reports/2026-10-31-m18-failover.md` §8; `docs/specs/game-host/game-host-internals.md` §9.3, §9.4, §13;
  `docs/specs/platform/room-lifecycle.md` §1.7; `docs/specs/api-design/room-rest-api.md` §1, §7;
  `docs/specs/api-design/room-websocket.md` *Snapshot Delivery*, *Error codes*
- **Satisfies:** `platform-architecture.md` FR-FAIL-002, FR-FAIL-003
- **Done when:** tests that fail on the code before show that a sync moves a session off a dead host, that one lost host counts once
  however many calls find it gone, that a refused subscription and a room read name the live owner, and that the browser client opens a
  new socket to it; with two Platforms and two Game Hosts running, killing a Game Host and stopping a Platform in mid-game lose no game;
  the documents state one rule for what counts as a failure.

### IMP-M22-15 — A lobby that stands still and shows how a start is going

A start can take a second or, on a cold stack, most of a minute, and the lobby said little meanwhile. Messages also came and went above the
player list and pushed it up to 260 px. The owner asked on 2026-12-24 for honest progress for everyone, in the lobby and not on a new
screen, for a layout that does not move, and for plain ASCII in everything a user reads.

- **Repo:** `turnbase-platform`, `turnbase-frontend`, `turnbase-game-tictactoe`, `turnbase-game-7wonders-duel`, `turnbase`
- **Depends on:** `IMP-M22-10`
- **Read first:** ADR-0018 decision 4; `docs/specs/api-design/room-websocket.md` § *GAME_START_STATUS*;
  `docs/specs/platform-frontend/immersive-room.md` §2; `docs/specs/platform-frontend/design-system.md` §5
- **Satisfies:** `platform-views.md` VW-RLOBBY-018, VW-RLOBBY-019; `platform-ui-library.md` NFR-DX-005
- **Done when:** the platform repeats the phase of a running start every 3 s and every start ends in `GAME_STARTED` or `FAILED`; host,
  guest and whoever reloads mid-start see what is happening, without polling; the lobby stays until the game reports ready; no element
  of a two-seat lobby changes its position between waiting, ready, starting and failed, on desktop and phone; lint refuses non-ASCII text.

### IMP-M22-16 — When something breaks, an alert says so and a page says what to do

Three alerts the requirements ask for were never built (FR-ALERT-003, 006, 007), nothing said that a service was down or that games had
stopped starting, and no alert said what to do about it.

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M22-15`
- **Read first:** `docs/requirements/platform-operations.md` § alerts; `docs/specs/deployment/observability.md` §2, §6;
  `docs/specs/platform/room-lifecycle.md` §5, §6
- **Satisfies:** `platform-operations.md` FR-ALERT-003, FR-ALERT-006, FR-ALERT-007, FR-ALERT-008, FR-ALERT-009, FR-ALERT-011
- **Done when:** the platform counts how each game start ended (with the reason and the time it took) and the games ended by the retry
  limit, every series present from the start at zero; the alerts `GameSessionFailureRate`, `ReconciliationRepairsPersist`, `TeardownOwed`,
  `ServiceDown` and `GameStartsFailing` exist and each has a promtool test that sees it fire, stay quiet and clear; every alert links to
  its own runbook page, and CI fails for an alert without a page or a page without an alert.

### IMP-M22-17 — PostgreSQL and Redis are watched, and one screen shows where it breaks

PostgreSQL is what breaks first under load, and it was visible only through the platform's connection pool. Two dashboards the specification
lists were missing, and the Kubernetes chart had none at all.

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M22-16`
- **Read first:** `docs/specs/deployment/observability.md`; `docs/specs/deployment/local-environment.md` §1, §7.9;
  `docs/specs/deployment/secrets-and-configuration.md` §1, §4; `docs/specs/deployment/hosted-environment.md` §3, §6
- **Satisfies:** `platform-operations.md` FR-ALERT-010, FR-MET-004, FR-MET-005
- **Done when:** the full Compose stack and the chart with observability on run an exporter for PostgreSQL (its own role, which reads
  statistics and no table) and one for Redis, and the minimal stack runs neither; `PostgresDown` and `RedisDown` exist with tests and
  runbooks; Compose and the chart provision the same dashboard files, among them reliability, room lifecycle, Redis by concern and
  PostgreSQL with its slowest queries; on the local stack, stopping PostgreSQL, Redis and a Game Host each raises its alert, and starting
  it again clears it.

### IMP-M22-18 — An outage of PostgreSQL or Redis ends by itself, and is said in seconds

After a Redis outage of more than 10 s the platform gave up its rooms and waited for a restart that only Kubernetes performs; under Compose
nobody could join a room until someone restarted it by hand. During an outage requests hung for 30 to 60 s, or told a signed-in player that
their session was invalid.

- **Repo:** `turnbase-platform`, `turnbase-game-host`, `turnbase-frontend`, `turnbase`
- **Depends on:** `IMP-M22-17`
- **Read first:** `docs/specs/platform/room-lifecycle.md` §1; `docs/specs/game-host/game-host-internals.md` §9;
  `docs/specs/api-design/error-handling.md`; `docs/specs/api-design/room-websocket.md` *Error codes*;
  `docs/specs/api-design/room-rest-api.md` §2, §5; `docs/specs/deployment/local-environment.md` §3, §7.9
- **Satisfies:** `platform-architecture.md` FR-FAIL-006; `game-rooms.md` FR-JOIN-007; `platform-operations.md` FR-JOB-008
- **Done when:** a platform instance that lost its lease ends its process and is started again, under Compose as under Kubernetes; with
  PostgreSQL or Redis stopped or frozen, a REST request is answered `503 service-unavailable` within 8 s, never `401` or `500`, and a move, a
  state request and a room command are each answered with an error frame; two creates or joins sent by one player at the same moment leave the
  player in one room; a counter says how many games were moved off a lost Game Host.

### IMP-M22-19 — Failure drills anyone can repeat

The outages were tried by hand once. A drill that is a script finds what a change broke.

- **Repo:** `turnbase`
- **Depends on:** `IMP-M22-18`
- **Read first:** `docs/specs/deployment/local-environment.md` §8; `docs/specs/deployment/observability.md` §6
- **Satisfies:** `platform-architecture.md` FR-FAIL-006
- **Done when:** `scripts/failure-drills.mjs` breaks PostgreSQL, Redis (each stopped and frozen), the object storage, the Game Host, a game
  sandbox launcher and the platform, one at a time during a game, repairs only that part, and checks the answers during the outage, the
  recovery, the moves played before, the rest of the game and a new game; every drill passes, and with `--alerts` the outage's alert fires,
  is the only one Alertmanager tells a person, and clears; `docs/specs/deployment/failure-drills.md` has the results before and after.

### IMP-M22-20 — The server's data is backed up all the time, where the server cannot delete or read it

Accounts, history and uploaded games were on one disk. Losing it lost everything.

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M22-19`
- **Read first:** `docs/decisions/0025-continuous-encrypted-backups.md`; `docs/specs/deployment/backup-and-restore.md`;
  `docs/specs/deployment/observability.md` §6; `docs/specs/deployment/secrets-and-configuration.md` §1
- **Satisfies:** `platform-operations.md` FR-BKP-001, FR-BKP-002, FR-BKP-003, FR-ALERT-012, NFR-BKP-001
- **Done when:** `make up-backup` starts the Compose stack with backups; without anybody asking, a full copy, the database's changes, the game
  files and the list of deleted accounts are in the store; the server's credential cannot delete them and the copy cannot be read with what the server
  holds; Prometheus shows the age of each part; each of the four alerts has a rule test and a runbook; the OpenTofu templates give the bucket the same
  rules.

### IMP-M22-21 — A restore that is tested for every change

A backup that nobody restored is a hope.

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M22-20`
- **Read first:** `docs/specs/deployment/backup-and-restore.md`; `docs/specs/platform/data-model-accounts.md` (`user_session`);
  `docs/decisions/0004-account-erasure-pseudonymization.md`
- **Satisfies:** `platform-operations.md` FR-BKP-004, FR-BKP-005, FR-BKP-006, NFR-BKP-002
- **Done when:** `deploy/backup/restore.sh` restores a server in place to a moment and a new server with other passwords to the end; accounts deleted since are
  deleted again and every earlier session has ended before the platform serves anybody; a database in the way, the wrong private key and missing game files are
  each named; `deploy/backup/test/round-trip.sh` checks all of it in the pipeline; an operator has a page with the steps.

### IMP-M22-22 — Creating and joining a room holds the database for a shorter time

The connection pool was the first thing to break in the load tests, on creating and joining rooms.

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M22-21`
- **Read first:** `docs/specs/api-design/room-rest-api.md` §2, §5; `docs/specs/deployment/load-testing.md` §13 findings 1 to 3
- **Satisfies:** `platform-operations.md` FR-DBQ-001, FR-DBQ-002, FR-DBQ-003
- **Done when:** an uncommitted join blocks no other room of the same game; a join that waited for the room sees the seat taken meanwhile; both have a test;
  `GamePathQueryCostIT` holds a create to four room statements and a join to six; the REST answers are unchanged; `loadtest/room-churn.sh` compares two
  builds, and its report has the figures before and after.

### IMP-M22-23 — The connection pool measured again, and the later steps decided

PostgreSQL has had four cores since `IMP-M18-02`, and the pool size was measured on two.

- **Repo:** `turnbase`
- **Depends on:** `IMP-M22-22`
- **Read first:** `docs/specs/deployment/local-environment.md` §7.9; `loadtest/reports/2026-10-23-m17-pool-sizing.md`;
  `docs/specs/deployment/load-testing-phase-b.md` §4.5
- **Satisfies:** `platform-operations.md` FR-DBQ-005
- **Done when:** three pool sizes are measured against PostgreSQL on 4 cores, each more than once; `local-environment.md` §7.9 has the result and its limits; ADR-0026
  names each later step of scaling the database and the measurement that starts it.

### IMP-M22-24 — Reliability, its limits and what went wrong, told in the repository

The first four steps left their results in specifications and reports, where a visitor does not look. The README described the project as it was before the release.

- **Repo:** `turnbase`, the READMEs of `turnbase-platform`, `turnbase-game-host`, `turnbase-common` and `turnbase-sdk`; for the fault the quickstart showed,
  the proxy of `turnbase-frontend` and the chart of `turnbase-platform`
- **Depends on:** `IMP-M22-23`
- **Read first:** `docs/specs/deployment/failure-drills.md`; `docs/specs/deployment/backup-and-restore.md`; `docs/specs/deployment/observability.md` §6;
  `loadtest/reports/SUMMARY.md`; ADR-0018, ADR-0023, ADR-0026; `loadtest/reports/2026-10-31-m18-failover.md`
- **Satisfies:** nothing in the requirements; the owner's request that the project be transparent (2026-12-24)
- **Done when:** `docs/reliability.md` says what happens when each part fails, what data can be lost, how much was carried and what has not been shown, and every claim
  links to its evidence; `docs/incidents/` has a report for each of six faults, with its cause, its fix and what guards against it; the README's quickstart has been
  followed from a fresh public clone with empty caches; no README says that nothing is released yet; the platform can be replaced
  while the frontend runs (drill `platform-replace`); the pictures show the current lobby.

---

## M23 — Games uploaded by users

Opened 2026-12-26 by [ADR-0027](../decisions/0027-user-game-uploads.md) and [ADR-0028](../decisions/0028-seaweedfs-behind-the-s3-contract.md). Registered users upload games that
are scanned, reviewed, reported and stopped when needed, without the platform ever trusting them. **Uploads stay switched off until `IMP-M23-13` is done.**
The design is `docs/superpowers/specs/2026-12-26-user-game-uploads-design.md`, and the steps are in `docs/superpowers/plans/2026-12-26-user-game-uploads.md`. "§" below means a section
of the design. The plan holds the steps of the first two items; every later item gets its own when it starts.

### IMP-M23-01 — Decisions, requirements and the register

- **Repo:** `turnbase`
- **Depends on:** —
- **Read first:** the design, §1 to §14
- **Satisfies:** —
- **Done when:** ADR-0027 (user uploads) and ADR-0028 (storage) are accepted; ADR-0023 decision 9 points to the first as its amendment; every requirement changed or added by the design has an ID; the register has all thirteen items; the corpus check is clean.

### IMP-M23-02 — Storage: SeaweedFS, a contract, a key per service

- **Repo:** `turnbase-platform`, `turnbase-game-host`, `turnbase`
- **Depends on:** `IMP-M23-01`
- **Read first:** the design, §10; ADR-0028; `docs/specs/deployment/local-environment.md`; `docs/specs/api-design/file-uploads.md`
- **Satisfies:** ADR-0028
- **Done when:** the contract test passes on SeaweedFS with 512 MB of memory and can be pointed at another provider by environment variables; Compose and Helm run SeaweedFS; the platform and the Game Host have different keys and the Game Host's can only read `artifacts/`; signed URLs name a configurable public address; the storage drill, the recovery test and the backup round trip pass.

### IMP-M23-03 — The scan rules and `turnbase-check.jar`

- **Repo:** `turnbase-sdk`, both games, `turnbase`
- **Depends on:** `IMP-M23-01`
- **Read first:** the design, §7; ADR-0027; `docs/specs/manifest/bundle-format.md`
- **Satisfies:** `game-development-experience.md` FR-SCAN-008 to FR-SCAN-012
- **Done when:** `java -jar turnbase-check.jar game.zip` prints rule number, file, reason and fix, and exits 0 on a pass and 1 on a FAIL; each rule has one test that hits it and one honest example that does not; the platform's validator and the command use one rule file with a version number; both official games pass without minified code; the hostile test game does not pass; the published guidelines list every rule, plus what no scan can decide.

### IMP-M23-04 — Scan workers and the queue

- **Repo:** `turnbase-common`, `turnbase-scan-worker` (new), `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M23-02`, `IMP-M23-03`
- **Read first:** the design, §6, §10; ADR-0027; ADR-0028; `docs/specs/manifest/bundle-format.md`; `docs/specs/platform/data-model-catalog.md`
- **Satisfies:** `game-development-experience.md` FR-SCAN-001 to FR-SCAN-005
- **Done when:** a version goes `QUEUED`, `PROCESSING`, then `ACTIVE`, `READY` or `FAILED`; every scan is a row in `game_scan`; the queue survives a restart of the platform and of a worker; two platform instances never finish the same scan, and one whose lease expired cannot write its result; three crashes end in "We could not scan this file" and an alert; the worker container has no route to the internet, no database password, storage key, login key or admin password, and a read-only disk; it reads and writes files only through links the platform signs for that one version; the platform never opens an archive and checks sizes, counts and paths in a worker's answer again; the backup, which uses the platform's key today, has a read-only key of its own, and a restore uses the store's administrator key; official games go through the workers.

### IMP-M23-05 — What a room runs: hash, disabling, streaming, room life, old versions

- **Repo:** `turnbase-common`, `turnbase-platform`, `turnbase-game-host`, `turnbase`
- **Depends on:** `IMP-M23-04`
- **Read first:** the design, §4, §11; `docs/specs/internal-grpc/gamehost.proto`; `docs/specs/platform/room-lifecycle.md`; `docs/specs/game-frontend/game-asset-serving.md`
- **Satisfies:** `game-development-experience.md` FR-SCAN-014; `admin-tooling.md` FR-SANC-005; `game-rooms.md` FR-LIFE-007; `game-catalog.md` FR-GAME-011
- **Done when:** a JAR whose hash differs from `backend_sha256` is refused before it starts, with an alert; a disabled version is refused at room creation, at start and when its files are requested; game files are streamed; only the frontend directory named in the manifest is published; a room closes 24 hours after creation with a warning 30 minutes before, and a running game ends without a result; an old version's files are deleted after its last room closes and never before.

### IMP-M23-06 — Creating and managing games, and the limits

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M23-04`
- **Read first:** the design, §4, §5; `docs/specs/api-design/file-uploads.md`; `docs/specs/platform/data-model-catalog.md`
- **Satisfies:** `game-development-experience.md` FR-SCAN-006, FR-SCAN-007, FR-UPLOAD-007; `game-catalog.md` FR-GAME-006, FR-GAME-008, FR-GAME-010, FR-GAME-012, FR-GAME-014
- **Done when:** a registered user creates, edits, delists and deletes games over REST; each limit in Global Constraints is enforced by the server, with the exact time in the answer; the signed URL fixes size and hash and refuses overwriting; an update of a catalogue game waits as `READY` while the approved version stays live; two requests at the same moment cannot pass a limit that allows one.

### IMP-M23-07 — "My games" and the upload page

- **Repo:** `turnbase-frontend`, `turnbase`
- **Depends on:** `IMP-M23-06`
- **Read first:** the design, §4; `docs/requirements/platform-views.md`
- **Satisfies:** `game-development-experience.md` FR-UPLOAD-001, FR-SCAN-006; `game-catalog.md` FR-GAME-001
- **Done when:** every status in the design is shown with its text; a failed scan lists rule, file and fix; a closed browser tab during an upload leaves a state the user can leave by themselves; "Not reviewed" appears on the game page and in the room; a guest does not see the page; checked by hand in a browser at phone and desktop width.

### IMP-M23-08 — Reports, player counts, automatic pause

- **Repo:** `turnbase-platform`, `turnbase-frontend`, `turnbase`
- **Depends on:** `IMP-M23-05`, `IMP-M23-06`
- **Read first:** the design, §8.1, §8.2, §8.4
- **Satisfies:** `admin-tooling.md` FR-RPRT-001 to FR-RPRT-010
- **Done when:** only somebody who played may report, once per game; the table of players and reporters in section 8.2 is a test, row by row; a pause leaves running rooms alone; dismissed reports protect that version for 30 days; "Security" and "illegal content" raise an alert at once; deleting an account deletes its `game_play` rows; the owner cannot learn who reported.

### IMP-M23-09 — Sanctions, the log and appeals

- **Repo:** `turnbase-platform`, `turnbase-frontend`, `turnbase`
- **Depends on:** `IMP-M23-08`
- **Read first:** the design, §8.3; `docs/specs/api-design/admin-rest-api.md`
- **Satisfies:** `admin-tooling.md` FR-SANC-001 to FR-SANC-008
- **Done when:** pause, resume, take down, upload block and ban each work through the admin API, need a reason, are written to a log the application cannot change, and tell the owner the rule and the decision; a takedown ends running rooms with a clear message; a ban signs the user out everywhere; one appeal per decision.

### IMP-M23-10 — The administration page

- **Repo:** `turnbase-platform`, `turnbase-frontend`, `turnbase`
- **Depends on:** `IMP-M23-09`
- **Read first:** the design, §12; `docs/specs/api-design/admin-rest-api.md`
- **Satisfies:** `admin-tooling.md` FR-ADM-003, FR-ADM-004; `game-development-experience.md` FR-SCAN-013
- **Done when:** it is reachable only on a loopback address; a request without the custom header or from another origin is refused; text written by a developer is shown as text, proved with a script tag in a game title; a reviewer account can host a submitted version; the review shows what changed since the last approved version; Grafana links to it.

### IMP-M23-11 — Rescans of popular and rising games

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M23-08`
- **Read first:** the design, §9
- **Satisfies:** `game-development-experience.md` FR-SCAN-015
- **Done when:** popular and rising games are chosen by configuration that a test changes; at most 5 a day; rescans never delay uploads when both pools run, and on one worker follow every fourth upload; a failed rescan opens a case and leaves the game running, unless the rule says "stop at once"; a panel shows how many games each criterion selects.

### IMP-M23-12 — Alerts, a dashboard, a runbook and an abuse drill

- **Repo:** `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M23-09`, `IMP-M23-11`
- **Read first:** the design, §6, §9; `docs/specs/deployment/observability.md`; `docs/specs/deployment/failure-drills.md`
- **Satisfies:** —
- **Done when:** the oldest queue entry over 15 minutes, crashing scans, a hash mismatch, a full store and an urgent report each have an alert and a runbook page; one dashboard shows the way from upload to play; the drill (a crashing bundle, a flood of uploads, a false-report campaign) runs from one command and leaves other users unaffected.

### IMP-M23-13 — The hostile game, the security reviews, uploads on

- **Repo:** all
- **Depends on:** `IMP-M23-01` to `IMP-M23-12`, `IMP-M23-14`
- **Read first:** the design, §2; ADR-0023; ADR-0027
- **Satisfies:** ADR-0027 decision 11
- **Done when:** the hostile game runs against the production profile locally and reaches nothing outside its sandbox; reviews of the scan worker, the upload path, the administration page and the sandbox are written down, with who did them and that they are not independent; no serious finding is open; `bundle.runtime.trust` (`bundle-format.md` E4), which today lets only official games use the one runtime there is, accepts users' games; then uploads are on in the production profile and the switch is shown to work both ways.

### IMP-M23-14 — When the SDK or the rules change

- **Repo:** `turnbase-sdk`, `turnbase-platform`, `turnbase`
- **Depends on:** `IMP-M23-04`
- **Read first:** `docs/specs/manifest/bundle-format.md` §6; ADR-0027; `game-development-experience.md` NFR-COMPAT-001
- **Satisfies:** `game-development-experience.md` FR-SCAN-016, NFR-COMPAT-001
- **Done when:** a start of the platform names every live version outside the supported range in a warning and a metric (`bundle-format.md` §6.3); such a version is refused at room creation with a message that says why, and its running rooms go on; the current rules version and the supported range have a public address, and `turnbase-check.jar` warns when it is older than either and still works without a network; a rule can carry the date from which it fails uploads, is a warning before that, and a test shows both sides of the date; the published guidelines say that before 1.0 a change of the SDK can require a game to be built and uploaded again.

---

## Readiness gates

Populated from
[`../reviews/2026-08-16-implementation-readiness/INDEX.md`](../reviews/2026-08-16-implementation-readiness/INDEX.md).

<!-- GATES:BEGIN -->
The 2026-08-16 readiness audit returned **23 blockers. All 23 are now closed** — see
[`../reviews/2026-08-16-implementation-readiness/INDEX.md`](../reviews/2026-08-16-implementation-readiness/INDEX.md)
for the register, where each entry carries the evidence and a `**Closed:**` line naming the
resolution.

**Every work item in the register above is ungated.** Status reverts to whatever the item's own
dependencies imply. The table below is a record of what changed, not an overlay to consult before
starting work — each fix is already carried by the item it affects.

| Gate | Closed by | What changed |
|---|---|---|
| IR-01 | `local-environment.md` §1, §5, §7.9 | Bucket named `turnbase-bundles`, created by a one-shot `minio/mc` init step. The application asserts its existence and never creates it |
| IR-02 | `secrets-and-configuration.md` §1, §4; `local-environment.md` §4, §7.9 | Two roles created by `deploy/compose/initdb/01-roles.sql`. `POSTGRES_USER` is `turnbase_owner`, not `turnbase_app` — naming the app role there would silently hand it superuser |
| IR-03 | `platform-operations.md` FR-CICD-003, OQ-002 | Coverage gate narrowed to unit + integration, the two categories that run at PR time |
| IR-04 | **new** `deployment/observability.md` | Full wiring: Actuator scrape, Logback JSON → Promtail → Loki, OTLP → Tempo, Grafana provisioning, Alertmanager rules. Promtail chosen over the Loki Docker driver because a plugin install is a step a clean-machine bootstrap cannot assume |
| IR-05 | `platform-views.md` VW-PROF-002…003, VW-FREN | The owner is exempt from their own privacy settings, stated as a rule and applied to five conditions |
| IR-06 | `room-lifecycle.md` §3.3 | The outbox insert is conditional on `active_session_id IS NOT NULL`, the same trigger step 4's Lobby exemption already used |
| IR-07 | `room-lifecycle.md` §1.5 layer 3, §1.6 | Drain- and self-eviction-initiated socket closes are tagged; the disconnect handler skips them |
| IR-08 | `room-chat-websocket.md`, `room-websocket.md` | Chat carries `version: null` and never advances the counter. No second sequence: FR-MSG-006 defines a missed message as lost, not as a gap |
| IR-09 | `room-lifecycle.md` §3.2, §5.1 duty 2; `data-model.md` §2, §5 | Two halves — `lost_announced_at` is stamped by every inline path, and duty 2 is additionally narrowed on `leave_reason` as a backstop. New partial index `room_participant_unannounced_idx` |
| IR-10 | `room-lifecycle.md` §4 | `detachSession` step 3 is a fenced, version-bumping `UPDATE`. Without the fence a stale owner closes a live room; without the bump every client discards the `ROOM_CLOSED` |
| IR-11 | `room-lifecycle.md` §4, §5.1 duty 2; `data-model-accounts.md` §5 | **No new table.** Owed closure rides the existing deferred tail; duty 2 gains the host disposition. The erasure transaction writes participant departures only |
| IR-12 | `room-websocket.md`, `room-lifecycle.md` §3.3, `data-model.md` §6, `manifest-schema.md`, `game-rooms.md`, `game-contracts.md` OQ-002 | Wire kept, schema deferred, **v1 behaviour declared**: `aiPlayers` always empty, `ADD_AI_PLAYER` always `AI_NOT_SUPPORTED`, `capabilities.ai: true` rejected at validation, the "not an AI" clause removed |
| IR-13 | **new** `api-design/room-rest-api.md` | Five endpoints: create, list, get, join, leave. REST is membership only; every in-room mutation stays STOMP |
| IR-14 | `flows/02-room-to-game-start.md` step 6; `game-host-internals.md` §9.1 | `session:{id}` has exactly one writer, the Game Host. Flow 02 names the keys Orchestration does write |
| IR-15 | `game-host-internals.md` §8.1, §9.1; `orchestration-gamehost-protocol.md` | The session record gains `lastOutcome` and `lastFailure`, so a replayed burned sequence returns its own failure rather than the previous input's effects |
| IR-16 | `gamehost.proto` service and field comments; protocol doc | Forward gaps are normal and must be accepted. All three sequence cases are stated at the field, because a codegen reader never sees the prose table |
| IR-17 | `api-design/websocket.md` § `GAME_EVENT`; `game-contracts.md` NFR-SEC-002 | Every effect address is validated against the producing session's membership at fan-out. The per-user queue secures the subscription, not the address |
| IR-18 | `manifest-schema.md`, `file-uploads.md`, `flows/08-upload-to-play.md` | Phase A is a synchronous `422`; everything after `confirm` is the version resource's `FAILED` state |
| IR-19 | `api-design/input-validation.md`; `game-catalog.md` | Assigned an owner. Markdown → React elements client-side, no HTML string anywhere, so the `dangerouslySetInnerHTML` ban stands unweakened |
| IR-20 | `platform-operations.md` FR-JOB-013; `local-environment.md` §7.2; both schema docs | The expiry purge job exists and is named. It is the only mechanism that ever removes an actionable notification |
| IR-21 | `shell-architecture.md` §5; `game-asset-serving.md` §6.1 | `allow-scripts allow-same-origin`, owned by `game-asset-serving.md`. `allow-scripts` alone makes `event.origin` `"null"` and silently breaks the whole relay |
| IR-22 | `shell-architecture.md` §6 *(new section)* | The platform origin's CSP, with `frame-src` still owned by `game-asset-serving.md` §6.3. The delegation now resolves |
| IR-23 | **new** `platform-frontend/design-system.md`; `onboarding-wizard.md` | Design system specified and folded into `turnbase-frontend` (CON-002 amended); onboarding wizard **cut from v1** — IMP-M6-07 is cancelled |

### Two resolutions that departed from the review's own suggestion

Recorded here because a future reader will otherwise reopen them.

- **IR-11 uses the existing deferred-tail mechanism rather than a new owed-closure table.** §5.1 duty
  2 already performs exactly this job for grace expiries resolved by a foreign instance, and a
  closure owed by an account deletion is the same shape of debt. ADR-0010's lesson is about keying
  such tables correctly, not about minting more of them.
- **IR-12 declares the v1 behaviour of the AI wire surface** rather than adding a schema
  representation or cutting `FR-HOST-003`. The protocol shape survives for when the AI interface
  lands; the implementer gets an unambiguous instruction today.

**IR-09's fix has two halves and Task 11 depended on the first** — that dependency is not visible
from either document, which is why it is written down here.
<!-- GATES:END -->

### Raised during remediation — both closed

| ID | What | Resolution |
|---|---|---|
| ~~IR-24~~ | ~~`game-rooms.md` NFR-SPEC-001 requires spectator capacity to be configurable, and no property name is assigned~~ | **Closed.** `turnbase.room.spectator-capacity`, default `8`, in `local-environment.md` §7.1 and named at all four call sites |
| ~~IR-25~~ | ~~`docs/requirements/` has no `INDEX.md`~~ | **Closed.** [`../requirements/INDEX.md`](../requirements/INDEX.md) lists all seventeen documents and the requirement prefixes each one *defines* — use it to resolve a qualifier before citing one |

**No review finding is open anywhere in the corpus**, and since ADR-0013 no `OQ-*` in
`platform-ui-library.md` is open either — three were dropped rather than answered, because Astryx had
already made the visual decisions they were asking the platform to make.

**On the *Satisfies* qualifiers above.** Each names the document that **defines** the requirement, not
one that merely cites it. The two are easy to confuse: `game-history.md` discusses `FR-RET-003` at
length, but `platform-operations.md` defines it. Nineteen citations in this corpus had it the wrong
way round and were corrected; `../requirements/INDEX.md` is the lookup that prevents the next one.
