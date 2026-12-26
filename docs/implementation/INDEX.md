# Implementation Registry

The tracker for building TurnBase v1. One row per unit of implementable work, each pointing at the
documents that already decided how it behaves.

## What this directory is for

`docs/requirements/` says **what** the system must do. `docs/specs/` says **how** it is designed.
Neither says **what to build next, in what order, and how you know it is finished.** That is this
document.

It exists because Phase 1 is executed largely by implementation agents running at low reasoning
effort. Such an agent is good at writing code against a precise brief and bad at reconstructing
architecture from seventeen requirements documents. Every work item below therefore carries an
explicit **Read first** list — the minimum set of documents that fully determine the item — and a
**Done when** clause that is checkable without judgement.

If you are an implementation agent: find your work item, read exactly the documents it names, and
build exactly what the *Done when* clause describes. If the documents contradict each other or leave
a decision to you, **stop and escalate** — do not choose. An unrecorded choice made here is a defect
that surfaces three milestones later. Record it against the item's *Gate* field.

## Files

| File | Purpose |
|------|---------|
| [INDEX.md](INDEX.md) | This file — registry conventions, the milestone map, and how to read a work item |
| [conventions.md](conventions.md) | **Code and build conventions** — package layout, formatting, tests, coverage, git, cross-repo versions. Normative, and shared by every item |
| [registry.md](registry.md) | The register of **open** milestones (M22, M23), one line per closed milestone, and the readiness gates. Per-item detail: read-lists, requirements satisfied, done-when clauses |
| [archive/M0-bootstrap.md](archive/M0-bootstrap.md) | Closed milestone M0: its register rows and item sections, verbatim |
| [archive/M1-accounts-and-sessions.md](archive/M1-accounts-and-sessions.md) | Closed milestone M1: its register rows and item sections, verbatim |
| [archive/M2-rooms-and-realtime.md](archive/M2-rooms-and-realtime.md) | Closed milestone M2: its register rows and item sections, verbatim |
| [archive/M3-game-execution.md](archive/M3-game-execution.md) | Closed milestone M3: its register rows and item sections, verbatim |
| [archive/M4-catalog-and-upload.md](archive/M4-catalog-and-upload.md) | Closed milestone M4: its register rows and item sections, verbatim |
| [archive/M5-history-statistics-notifications.md](archive/M5-history-statistics-notifications.md) | Closed milestone M5: its register rows and item sections, verbatim |
| [archive/M6-platform-frontend.md](archive/M6-platform-frontend.md) | Closed milestone M6: its register rows and item sections, verbatim |
| [archive/M7-mvp-review-remediation.md](archive/M7-mvp-review-remediation.md) | Closed milestone M7: its register rows and item sections, verbatim |
| [archive/M8-regression-review-remediation-and-mvp-vi.md](archive/M8-regression-review-remediation-and-mvp-vi.md) | Closed milestone M8: its register rows and item sections, verbatim |
| [archive/M9-mvp-completeness-audit-remediation.md](archive/M9-mvp-completeness-audit-remediation.md) | Closed milestone M9: its register rows and item sections, verbatim |
| [archive/M10-e2e-security-audit-remediation.md](archive/M10-e2e-security-audit-remediation.md) | Closed milestone M10: its register rows and item sections, verbatim |
| [archive/M11-spring-boot-4-migration.md](archive/M11-spring-boot-4-migration.md) | Closed milestone M11: its register rows and item sections, verbatim |
| [archive/M12-turnbase-visual-identity.md](archive/M12-turnbase-visual-identity.md) | Closed milestone M12: its register rows and item sections, verbatim |
| [archive/M13-prototype-fidelity.md](archive/M13-prototype-fidelity.md) | Closed milestone M13: its register rows and item sections, verbatim |
| [archive/M14-game-start-resilience.md](archive/M14-game-start-resilience.md) | Closed milestone M14: its register rows and item sections, verbatim |
| [archive/M15-load-and-scalability-testing-phase-a.md](archive/M15-load-and-scalability-testing-phase-a.md) | Closed milestone M15: its register rows and item sections, verbatim |
| [archive/M16-pre-phase-b-fixes.md](archive/M16-pre-phase-b-fixes.md) | Closed milestone M16: its register rows and item sections, verbatim |
| [archive/M17-database-capacity.md](archive/M17-database-capacity.md) | Closed milestone M17: its register rows and item sections, verbatim |
| [archive/M18-load-testing-phase-b-capacity-and-autosc.md](archive/M18-load-testing-phase-b-capacity-and-autosc.md) | Closed milestone M18: its register rows and item sections, verbatim |
| [archive/M19-the-immersive-game-room.md](archive/M19-the-immersive-game-room.md) | Closed milestone M19: its register rows and item sections, verbatim |
| [archive/M20-refinement.md](archive/M20-refinement.md) | Closed milestone M20: its register rows and item sections, verbatim |
| [archive/M21-public-release.md](archive/M21-public-release.md) | Closed milestone M21: its register rows and item sections, verbatim |

## Related

- [`../reviews/2026-08-16-implementation-readiness/INDEX.md`](../reviews/2026-08-16-implementation-readiness/INDEX.md) — the audit that qualified this corpus for implementation. All 23 of its blockers are closed; two findings raised *during* remediation (IR-24, IR-25) remain open and are documentation defects, not gates.
- [`../reviews/2026-10-01-mvp-implementation-review/INDEX.md`](../reviews/2026-10-01-mvp-implementation-review/INDEX.md) — black-box run of the MVP stack: the API and Game Host work, but the frontend room views are placeholders (MR-01) and `IMP-M6-04`/`05` are `DONE` without satisfying their `VW-*` entries.
- [`../reviews/2026-10-03-mvp-regression-review/INDEX.md`](../reviews/2026-10-03-mvp-regression-review/INDEX.md) — second black-box run after `IMP-M7-01…13`: the play loop works and 10 of 11 first-review findings are closed, but Profile/Settings/Friends return 500 (RR-01, RR-02), a forfeit writes no history (RR-03) and rooms emptied around a game end are not closed (RR-04).
- [`../reviews/2026-10-04-mvp-completeness-audit/INDEX.md`](../reviews/2026-10-04-mvp-completeness-audit/INDEX.md) — third end-to-end run, after M8: every view and the play loop work, and all ten regression findings are closed. Opened `IMP-M9-01…09`: lobby friend invitations are not built (CA-01), `owner` is ignored by the catalog listing (CA-02), Tic-Tac-Toe never names the winner (CA-03), the catalog's *Create room* is clipped at desktop widths (CA-04), and a leave reaches the engine late (CA-05).
- [`../reviews/2026-10-10-e2e-security-audit/INDEX.md`](../reviews/2026-10-10-e2e-security-audit/INDEX.md) — fourth end-to-end run, after M9, paired with a security read of auth, WebSockets, upload and rate-limit paths. Opened `IMP-M10-01…24` (Critical→Info): an ownerless-game upload is authorized (AUD-01), a wildcard STOMP subscribe leaks another user's queue (AUD-02), and unauthorized joins still reach Redis (AUD-03) among others. One spec defect (`IMP-GATE-96`) was opened and closed: the version upload sub-routes were not stated to be owner-scoped.
- [`../specs/INDEX.md`](../specs/INDEX.md) — design specifications.
- [`../specs/flows/INDEX.md`](../specs/flows/INDEX.md) — read the relevant flow before starting any item that spans components.

---

## Conventions

### Item identifiers

`IMP-<milestone>-<nn>`, e.g. `IMP-M1-03`. Identifiers are permanent; a cancelled item is struck
through rather than renumbered, and its number is never reused.

### Status vocabulary

| Status | Meaning |
|---|---|
| `BLOCKED` | A gate is open. The item cannot start. The gate is named in the item's *Gate* field. |
| `READY` | All gates closed, all dependencies `DONE`. An agent may pick this up now. |
| `WIP` | In progress. The owning session or agent is named. |
| `PARTIAL` | Part of the item is merged, but its *Done when* clause does not hold yet. The item's `**Remaining:**` line says what is still owed. It is picked up before any `READY` item — once every ID in its *Depends on* is `DONE`. |
| `REVIEW` | Code complete, awaiting a passing pipeline. |
| `DONE` | Merged, tests green, and — if the item touches a submodule — the submodule ref in this repo is updated. |
| `CANCELLED` | The requirement it implemented was cut. The heading is struck through and kept; the number is never reused. |

### Archive

Once every item of a milestone is `DONE` (or `CANCELLED`), its register rows and item sections move,
verbatim, to `archive/<milestone>-<slug>.md` and `registry.md` keeps one line for it (`IMP-M20-01`). Nothing is
deleted: specs, requirements and ADRs cite `IMP-*` identifiers and each resolves to a section in the register
or an archive. **A session does not read the archive** unless an item's read-list names it. `check-corpus.py`
enforces that each row and its section sit in the same file and that every cited identifier resolves
(`registry` and `items`).

### Where status lives, and who writes it

**The register table at the top of [`registry.md`](registry.md) is the only place status is
recorded.** Item sections do not repeat it — two copies of a status is one copy that is wrong.

**Whoever works the item writes the status, at the moment the transition happens, in the same commit
as the work.** Not at the end of the session, and not from memory afterwards:

| Transition | When | Also do |
|---|---|---|
| `READY` → `WIP` | Before the first edit, not after | Append ` (session N)` to the status cell |
| `WIP` → `PARTIAL` | The session ends with work merged but the *Done when* clause not yet holding | Drop the session marker; add or replace the `**Remaining:**` line in the item's section |
| `PARTIAL` → `WIP` | Before the first edit of the session that continues it | Append ` (session N)`; keep the `**Remaining:**` line until the item is `DONE` |
| `WIP` → `REVIEW` | Code complete, merged to `master`, pipeline running | — |
| `REVIEW` → `DONE` | Pipeline green **and** the submodule ref bumped here | Drop the session marker and any `**Remaining:**` line |
| any → `BLOCKED` | The moment a gate opens | Add the `Gate:` line to the item's section |

A status is a claim about the world, so the same rule applies to it as to a *Done when* clause: do
not write `DONE` because the code exists. Write it when the pipeline is green and the ref is bumped.

**Three invariants, checked mechanically by `scripts/check-corpus.py registry`:**

1. Every ID in the register table has a section below, and every section has a table row.
2. `BLOCKED` in the table ⟺ a `Gate:` line in the section. Neither can exist without the other.
3. `PARTIAL` in the table ⟹ a `**Remaining:**` line in the section, and a `**Remaining:**` line
   exists only on a `PARTIAL`, `WIP` or `BLOCKED` item. A `DONE` item owes nothing.

The second one is what stops a gate from being carried in someone's head, and it is why the `Gate:`
line is a format rather than a note.

### Partly done items

An item often takes more than one session. Ending a session with part of it merged is normal; marking
it `DONE` early is not, because its dependents then look ready to start on work that does not exist
yet. So the session sets the item to `PARTIAL` and says, in one line in the item's section, what is
still owed:

```
**Remaining:** <what the Done when clause still lacks, concrete enough to start on>. (session <N>)
```

There is one such line per item. The next session replaces it rather than adding another, and the
line is removed when the item becomes `DONE`. The whole history belongs in commits and `STATUS.md`,
not here.

A `PARTIAL` item is picked up before any `READY` one, so that no item stays half-built while others
are started. If what is still owed cannot be built because something outside the item is missing,
that is a gap in the registry, not a reason to leave the item `PARTIAL`: open a gate (below), or add
the missing item and make this one depend on it.

### The `DONE` bar

Per `CLAUDE.md`, a submodule ref in this repo is updated **only after** that submodule's build and
tests pass. An item is not `DONE` because the code exists; it is `DONE` when the pipeline is green
and the ref is bumped.

### Gates

A **gate** is an open question or audit finding that must be resolved before the item can be built
correctly. Gates cite the audit finding ID from
[`../reviews/2026-08-16-implementation-readiness/INDEX.md`](../reviews/2026-08-16-implementation-readiness/INDEX.md)
or an `OQ-*` in a spec. An item with an open gate is `BLOCKED`, and the fix belongs in the
**specification**, not in the code.

**No item is currently gated.** A `Gate:` line appears on an item only when one is open, so its
absence means what it says. If you open one while implementing, add the line and change the status —
do not carry the gate in your head.

#### Opening a gate — the format

```
**Gate:** <ID> — <the contradiction, in one sentence>.
Opened <YYYY-MM-DD>. Fix belongs in `<document>`.
```

`<ID>` is a spec's `OQ-*` when one already covers it, or a new `IMP-GATE-<nn>` when nothing does.

**Three things happen together, or none of them count:**

1. The `Gate:` line lands in the item's section and its register row becomes `BLOCKED`.
2. **The fix goes into the specification**, in this repository — not into the code, and not into a
   comment explaining what the code assumed.
3. A line appears under *Next Priorities* in `STATUS.md`, because a gate that only exists in the
   registry is invisible to whoever reads STATUS.md at the start of the next session.

#### What is and is not a gate

A gate is **the documents disagreeing, or leaving you a decision they should have made.** It is not a
task being hard, and it is not you disagreeing with a decision the documents made clearly.

The failure this exists to prevent is silent reconciliation: two documents conflict, you pick the one
that makes the code work, and nothing records that a choice was made. That choice surfaces three
milestones later as behaviour nobody can trace to a decision — and by then both documents still
disagree, so the next person makes the opposite choice somewhere else.

**Stopping is cheap. An unrecorded choice is not.** If you are weighing whether something clears the
bar, it clears the bar.

### What every item does *not* carry

[`conventions.md`](conventions.md) holds what is true for every item: package layout, formatting,
test suffixes and their plugins, the coverage wiring, the branch and commit format, and how the
repositories depend on each other. It is **not** repeated in read-lists — assume it, the way you
assume `CLAUDE.md`. An item names it explicitly only where that item is the one *establishing* the
convention rather than following it.

If you find yourself deciding something that reads like it should be the same across all forty
platform items, the answer belongs in `conventions.md` and its absence is a defect. Do not settle it
locally.

### What every item carries

Four fields, and they mean different things:

| Field | Contract |
|---|---|
| **Read first** | The minimum document set that fully determines the item. An implementation agent should not need to read anything outside it. If you do, that is a defect in the registry — record it. |
| **Satisfies** | The requirement IDs the item implements, document-qualified. Several IDs are reused across documents with unrelated meanings, so the bare ID is ambiguous and the qualifier is not decoration. |
| **Done when** | Checkable without judgement. If two people could disagree about whether it holds, it is written wrong. |
| **Gate** | Present only when something is open. |

Items also carry short **notes** where a spec contains a trap that a correct-looking implementation
walks straight into. Those notes are not summaries — they are the parts most likely to be got wrong,
pulled forward so a low-effort reader meets them before writing code rather than after.

---

## Milestone map

Ordering follows the dependency graph rather than document order, per `STATUS.md`.

| Milestone | Theme | Rationale for its position |
|---|---|---|
| **M0** | Repositories, local stack, schema baseline | Nothing can be built or run until `docker compose up` yields a migrated, seeded database. The baseline is also the first real test of whether the six schema documents are mutually consistent. |
| **M1** | Accounts, sessions, auth | The shortest vertical slice that exercises REST, Postgres, Redis and the rate limiter. Everything downstream needs a principal. |
| **M2** | Rooms and the realtime protocol | The most thoroughly specified and most subtle machinery in the corpus. Built before the catalog so the hard part is behind the easy part. |
| **M3** | Game Host and the first official game | ADR-0006 makes the MVP official-only, so the first game is simultaneously the proof that the GDK contract works. |
| **M4** | Catalog, upload, asset serving | Depends on M3 for a bundle worth validating. |
| **M5** | History, statistics, notifications, social | The CRUD tail. Order within it is a convenience. |
| **M6** | Platform frontend | Runs **in parallel** from M1 onward, not after M5 — each vertical slice needs a UI to be exercised by hand. Listed last only because its internal ordering follows the backend's. |
| **M7** | MVP review remediation | Added after the 2026-10-01 black-box review: the room views `IMP-M6-04`/`05` left unbuilt, the backend and game defects the review found, and the acceptance suite that re-runs it. |
| **M8** | Regression review remediation and MVP view completeness | Added after the 2026-10-03 regression review: five backend/game fixes (`01…05`), one minimal working UI item per MVP view including the game room (`06…14`), the client retry (`15`) and the acceptance suite that covers all of it (`16`). |
| **M9** | MVP completeness audit remediation | Added after the 2026-10-04 completeness audit: the two planned functions still unreachable from the UI (`01`, `02`), the game outcome (`03`), desktop layout (`04`), inline leave dispatch (`05`), settings (`06`), the Lobby-reload decision (`07`), polish (`08`) and the suite (`09`). |
| **M11** | Spring Boot 4 migration | Added 2026-10-10 by ADR-0016 after two CRITICAL `spring-webmvc` CVEs with no Boot 3.5 fix turned the Trivy gate red. **Runs before M10**, whose items all depend on `IMP-M11-08`. Corpus first (`01`), then platform (`02`–`04`) and Game Host (`05`–`06`) in the ordinary workflow with CI not awaited and *Done when* judged locally (`02`, `03`, `05` may leave a named part of the build red), then the running stack (`07`), then the green pipelines (`08`). |
| **M10** | E2E & security audit remediation | Added after the 2026-10-10 E2E & security audit: authorization and WebSocket-scoping fixes (the ownerless upload `01`, wildcard subscribe `02`, unauthorized-join writes `03`), rate-limit and proxy-trust hardening (`04…07`), the cold-start game-host wedge (`08`) and the Medium→Info tail (`09…24`), Critical first. |
| **M12** | TurnBase visual identity | Added 2026-10-11 by ADR-0017: the approved prototype look replaces the stock Astryx theme across every view. The built theme and appearance switch (`02`), the shared `src/ui/` layer (`03`), then every view as a hook plus a presentational component (`04…10`), then the sweeps in both appearances (`11`). **Services are not touched.** |
| **M13** | Prototype fidelity | Added 2026-10-12 by ADR-0017 §5 after the owner rejected the M12 build as not matching the approved prototype: shared kit (`01`), shell (`02`), then every screen (`03…07`), then side-by-side acceptance (`08`). |
| **M14** | Game start resilience | Added 2026-10-17 by ADR-0018: a start that waits for, retries and sets aside a cold, restarting or wedged Game Host (`01`), the Game Host's own boot watchdog (`02`), and lobby-wide progress feedback (`03`). |
| **M15** | Load and scalability testing, Phase A | Added 2026-10-18 from `docs/specs/deployment/load-testing.md`. Blockers first: spec groundwork and recon defects (`01`, `02`), toggleable rate limits (`03`), HTTP latency histograms (`04`), the Game Host's advertised address (`05`) and a chart that runs it (`06`); then the test definition: scaffold (`07`), k6 client and pair loop (`08`), scenarios and report template (`09`), the droppable `contexts` scenario (`10`); then the Phase A runs: parallelism and ramp-to-break (`11`), start-rate, default-limits and contexts (`12`), soak, up-down and the summary (`13`). Measurement only: degradations go into the reports and `load-testing.md` §13, never into new items. |
| **M16** | Pre-Phase-B fixes | Added 2026-10-19 from the 18 findings of Phase A (`load-testing.md` §13); every finding maps to an item (the table in the M16 section). The harness first (`01`), then the Game Host: wedge supervision (`02`), the cold-boot wedge (`03`), bounded boots (`04`), a shared Espresso engine spike (`05`), session bookkeeping (`06`); then the platform: room ownership (`07`), Redis keys of closed rooms (`08`), `KEYS` and gauge scans (`09`), thread bounds (`10`), the subscribe race (`11`); then the 300 s stall (`12`) and the CPU profile (`13`); then the two re-verification runs (`14`, `15`). The decisions an item states are the owner's: no item waits for an answer. `OQ-5` and `OQ-004` stay with the owner. |
| **M17** | Database capacity | Added 2026-10-22 from the M16 re-verification, where the 10-connection DB pool and PostgreSQL broke first (`platform-operations.md` FR-DBQ-*, NFR-DBQ-*). Three independent code items: the migration-window sweep re-read (`01`), game-path queries independent of retained history (`02`), an explicit pool size (`03`); then the pool size chosen by measurement (`04`) and the re-verification runs (`05`). Minimal by the owner's decision: batching, load shedding, PgBouncer and multi-instance are out of scope. |
| **M18** | Load testing Phase B: capacity and autoscaling | Added 2026-10-24 from the Phase B design round (`docs/specs/deployment/load-testing-phase-b.md`). Spec groundwork and ADR-0020 (`01`); capacity on one node with the Game Host's 2 freed cores given to PostgreSQL (`02…07`); the Platform scaling out with WebSocket room affinity, cross-instance state and a two-replica minimum (`08…10`); Game Host spreading, `OQ-5` decided by measurement, KEDA autoscaling and drain (`11…13`); the harness and the scaled runs, including `failover` (`14…17`). Redundancy and correctness before a higher ceiling (owner). |
| **M19** | The immersive game room | Added 2026-10-27 from the owner's playtest of 7 Wonders Duel. The game fills the window; the platform keeps one round dock button that expands into the room panel; the chat can float. Frontend and docs only (`01`). |
| **M20** | Refinement | Added 2026-11-04 from the refinement spike (`../reviews/2026-11-04-refinement-spike/INDEX.md`), before the repositories go public. The files every session reads first (`01`…`03`, `06`), checked code maps and code→spec references (`04`, `05`); an honest build and test cost: verified refs, a cost script, shared containers and context, `perf` tests out of the default build, overlap, one Trivy scan (`07`…`13`); code and architecture: the `RoomRepository` split, deployment profiles (ADR-0021), recovery from a full stop, startup time, `OQ-6`, thread growth, open-question triage (`14`…`20`); manifest credits (`21`) and the load-test record (`22`). Judged locally while CI is refused for billing. |
| **M21** | Public release | Added 2026-11-07 from the refinement spike (`RS-01`, `03`, `04`, `06`, `12`) and that day's checks. Apache-2.0 and a licence audit (`01`, `02`); a privacy and secrets gate (`03`); coordinates `io.github.turnbase-platform` / `@turnbase-platform/gdk` and distribution on GitHub only (ADR-0022, `04`, `05`); the landing page, the engineering story, READMEs, community files and settings as code (`06`…`08`); 7WD gated on the publisher (`09`); the flip, consumers on `0.1.0` with every secret gone, and an outside check (`10`…`12`). History kept as it is; noreply from 2026-11-07. |
| **M22** | Cloud deployment | Opened 2026-12-22 with the game sandbox of ADR-0023: every game untrusted, in a gVisor sandbox of its own. The corpus (`01`), the runtime merged with Espresso still the default (`02`), fewer launcher privileges (`03`), a shorter handler limit (`04`), then local Kubernetes, the switch and Espresso's removal (`07`), and after that separate machines, measured (`05`), gVisor's own signals (`06`) and an independent review (`08`). The chart fits a hosted environment (`12`) and OpenTofu templates describe one small server (`13`, ADR-0024). The owner postponed the deployment itself on 2026-12-23. Then the resilience programme: no game lost with a Game Host or a platform instance (`14`), a lobby that shows a start's progress (`15`), alerts, runbooks and dashboards (`16`, `17`), and what an outage does, with repeatable failure drills (`18`, `19`). |
| **M23** | Games uploaded by users | Added 2026-12-26 by ADR-0027 and ADR-0028. The decisions (`01`); SeaweedFS with a key per service (`02`); the public scan rules and command (`03`); scan workers and their queue (`04`); what a room runs (`05`); managing games and the "My games" page (`06`, `07`); reports, sanctions and the administration page (`08`…`10`); rescans (`11`); alerts and an abuse drill (`12`); what a changed SDK or rule means for uploaded games (`14`); the hostile game, the security reviews and only then uploads on (`13`). |

