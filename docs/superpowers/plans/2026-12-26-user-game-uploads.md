# User Game Uploads Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Registered users can upload games that are scanned, reviewed, reported and stopped when needed, without the platform ever trusting them.

**Architecture:** Bundles go from the browser straight to an S3-compatible store by signed URL. A queue in PostgreSQL feeds separate scan workers, which run the same rules as the SDK's command and publish the result. The gVisor sandbox and the separate game origin stay the security boundary; the scan is a signal.

**Tech Stack:** Java 21, Spring Boot 4.1, PostgreSQL 16, AWS SDK v2 for S3, SeaweedFS 4.59, Testcontainers, React 19 with Astryx, Docker Compose, Helm.

**Spec:** [2026-12-26-user-game-uploads-design.md](../specs/2026-12-26-user-game-uploads-design.md)

**How this plan is divided.** The milestone is fourteen items. Part 1 lists them all, with what makes each one done. Part 2 holds the steps for the first two, decisions and storage. Every later item gets its own steps when it starts, because they build on code that does not exist yet. Items are written `M23-01` here and get their register IDs in Task 1.

## Global Constraints

- Every game, official or not, is untrusted. The platform and the workers never run uploaded code during validation.
- Uploads stay closed (`turnbase.uploads.enabled=false`) until M23-13 is done.
- Nothing is deployed to a cloud. OpenTofu templates are checked and never applied.
- Minimum account age 14 days (0 locally); one scan per account per hour (0 locally), counted when a scan **starts**; 1 upload in progress; 10 games per account; bundle 64 MB, unpacked 256 MB. All are configuration.
- A room lives at most 24 hours from creation (configurable), with a warning 30 minutes before.
- No table for scans. Users see a status, never a queue position.
- Text shown to users is plain ASCII.
- Images are pinned: `chrislusf/seaweedfs:4.59@sha256:99e4fa17c0e5e449e75faa67957a6216b4c342f9c5ab868474c25d5f028c3aef`.
- The backup store stays on MinIO. Compose port bindings stay on `127.0.0.1`.
- Java 21 language level, `./mvnw spotless:apply` before landing. No pull requests; land with `scripts/git-land.sh` and delete the branch in the same session. A submodule ref is bumped only after its CI is green.
- `python3 scripts/check-corpus.py` is clean after every change under `docs/`.

## Review Focus

1. **A stack that already has games in the old store.** The database lists them but the new store is empty. A person expects to be told, not to meet a game that never loads. (Task 5)
2. **A disk that fills up.** The store shares it with PostgreSQL. Uploads must stop first, and the games already there keep working. (Tasks 2 and 5)
3. **Another container on the same network talking to the store's internal ports.** It must reach only the S3 port, and that port must refuse unknown keys. (Task 5)
4. **A secret with a quote or a backslash in it.** The store must refuse to start with a clear message, never start with a broken or open key list. (Task 5)
5. **The store killed during an upload.** No half-written file may appear under its final name. (Task 2)

---

# Part 1: the items

| Item | Repo | Depends on |
|---|---|---|
| M23-01 Decisions, requirements and the register | `turnbase` | none |
| M23-02 Storage: SeaweedFS, a contract, a key per service | `turnbase-platform`, `turnbase-game-host`, `turnbase` | 01 |
| M23-03 The scan rules and `turnbase-check.jar` | `turnbase-sdk`, both games, `turnbase` | 01 |
| M23-04 Scan workers and the queue | `turnbase-platform`, `turnbase` | 02, 03 |
| M23-05 What a room runs: hash, disabling, streaming, room life, old versions | `turnbase-common`, `turnbase-platform`, `turnbase-game-host`, `turnbase` | 04 |
| M23-06 Creating and managing games, and the limits | `turnbase-platform`, `turnbase` | 04 |
| M23-07 "My games" and the upload page | `turnbase-frontend`, `turnbase` | 06 |
| M23-08 Reports, player counts, automatic pause | `turnbase-platform`, `turnbase-frontend`, `turnbase` | 05, 06 |
| M23-09 Sanctions, the log and appeals | `turnbase-platform`, `turnbase-frontend`, `turnbase` | 08 |
| M23-10 The administration page | `turnbase-platform`, `turnbase-frontend`, `turnbase` | 09 |
| M23-11 Rescans of popular and rising games | `turnbase-platform`, `turnbase` | 08 |
| M23-12 Alerts, a dashboard, a runbook and an abuse drill | `turnbase-platform`, `turnbase` | 09, 11 |
| M23-13 The hostile game, the security reviews, uploads on | all | 01 to 12 |

02 and 03 can go in either order. 08 to 12 are finished before anybody can upload.

**M23-01, Decisions.** Design sections 1 to 14. *Done when:* ADR-0027 (user uploads) and ADR-0028 (storage) are accepted; ADR-0023 decision 9 points to the first as its amendment; every requirement changed or added by the design has an ID; the register has all thirteen items; the corpus check is clean.

**M23-02, Storage.** Design section 10. *Done when:* the contract test passes on SeaweedFS with 512 MB of memory and can be pointed at another provider by environment variables; Compose and Helm run SeaweedFS; the platform and the Game Host have different keys and the Game Host's can only read `artifacts/`; signed URLs name a configurable public address; the storage drill, the recovery test and the backup round trip pass.

**M23-03, Scan rules.** Design section 7. *Done when:* `java -jar turnbase-check.jar game.zip` prints rule number, file, reason and fix, and exits 0 on a pass and 1 on a FAIL; each rule has one test that hits it and one honest example that does not; the platform's validator and the command use one rule file with a version number; both official games pass without minified code; the hostile test game does not pass; the published guidelines list every rule, plus what no scan can decide.

**M23-04, Workers and queue.** Design sections 6 and 10. *Done when:* a version goes `QUEUED`, `PROCESSING`, then `ACTIVE`, `READY` or `FAILED`; the queue survives a restart of the platform and of a worker; two workers never finish the same version, and a worker whose lease expired cannot write its result; three crashes end in "We could not scan this file" and an alert; the worker container has no route to the internet, no login keys or admin password, a read-only disk and a database role that reaches only the columns it needs; the worker has its own storage key and the platform can no longer write `published/` or `artifacts/`, only delete; the backup, which uses the platform's key today, has a read-only key of its own, and a restore uses the store's administrator key; official games go through the workers.

**M23-05, What a room runs.** Design sections 4 and 11. *Done when:* a JAR whose hash differs from `backend_sha256` is refused before it starts, with an alert; a disabled version is refused at room creation, at start and when its files are requested; game files are streamed; only the frontend directory named in the manifest is published; a room closes 24 hours after creation with a warning 30 minutes before, and a running game ends without a result; an old version's files are deleted after its last room closes and never before.

**M23-06, Managing games.** Design sections 4 and 5. *Done when:* a registered user creates, edits, delists and deletes games over REST; each limit in Global Constraints is enforced by the server, with the exact time in the answer; the signed URL fixes size and hash and refuses overwriting; an update of a catalogue game waits as `READY` while the approved version stays live; two requests at the same moment cannot pass a limit that allows one.

**M23-07, My games.** Design section 4. *Done when:* every status in the design is shown with its text; a failed scan lists rule, file and fix; a closed browser tab during an upload leaves a state the user can leave by themselves; "Not reviewed" appears on the game page and in the room; a guest does not see the page; checked by hand in a browser at phone and desktop width.

**M23-08, Reports.** Design sections 8.1, 8.2 and 8.4. *Done when:* only somebody who played may report, once per game; the table of players and reporters in section 8.2 is a test, row by row; a pause leaves running rooms alone; dismissed reports protect that version for 30 days; "Security" and "illegal content" raise an alert at once; deleting an account deletes its `game_play` rows; the owner cannot learn who reported.

**M23-09, Sanctions.** Design section 8.3. *Done when:* pause, resume, take down, upload block and ban each work through the admin API, need a reason, are written to a log the application cannot change, and tell the owner the rule and the decision; a takedown ends running rooms with a clear message; a ban signs the user out everywhere; one appeal per decision.

**M23-10, Administration page.** Design section 12. *Done when:* it is reachable only on a loopback address; a request without the custom header or from another origin is refused; text written by a developer is shown as text, proved with a script tag in a game title; a reviewer account can host a submitted version; Grafana links to it.

**M23-11, Rescans.** Design section 9. *Done when:* popular and rising games are chosen by configuration that a test changes; at most 5 a day; rescans never delay uploads when both pools run, and on one worker follow every fourth upload; a failed rescan opens a case and leaves the game running, unless the rule says "stop at once"; a panel shows how many games each criterion selects.

**M23-12, Watching it.** Design sections 6 and 9. *Done when:* the oldest queue entry over 15 minutes, crashing scans, a hash mismatch, a full store and an urgent report each have an alert and a runbook page; one dashboard shows the way from upload to play; the drill (a crashing bundle, a flood of uploads, a false-report campaign) runs from one command and leaves other users unaffected.

**M23-14, When the SDK or the rules change** (added 2026-12-27; built before 13). *Done when:* see the register.

**M23-13, Opening.** Design section 2. *Done when:* the hostile game runs against the production profile locally and reaches nothing outside its sandbox; reviews of the scan worker, the upload path, the administration page and the sandbox are written down, with who did them and that they are not independent; no serious finding is open; then uploads are on in the production profile and the switch is shown to work both ways.

**Design to items:** sections 1 to 3: 01. Section 4: 05, 06, 07. Section 5: 02, 06. Section 6: 04, 12. Section 7: 03. Section 8: 08, 09. Section 9: 11. Section 10: 02, 04. Section 11: 05. Section 12: 10. Section 13: this table.

---

# Part 2: steps for M23-01 and M23-02

Paths in Tasks 2 to 6 are inside `turnbase-platform` unless they start with another repository's name. Set the JDK first:

```bash
export JAVA_HOME=~/.sdkman/candidates/java/21.0.13.1+2-tem PATH=~/.sdkman/candidates/java/21.0.13.1+2-tem/bin:$PATH
```

To run only some integration tests, without unit tests or the coverage gate:

```bash
./mvnw -q verify -Pintegration -Dtest=None -Dsurefire.failIfNoSpecifiedTests=false -Djacoco.skip -Dit.test='<names>'
```

### Task 1: Decisions, requirements and the register (M23-01)

**Files:**
- Create: `docs/decisions/0027-user-game-uploads.md`, `docs/decisions/0028-seaweedfs-behind-the-s3-contract.md`
- Modify: `docs/decisions/INDEX.md`, `docs/decisions/0023-every-game-in-its-own-gvisor-sandbox.md` (decision 9)
- Modify: `docs/requirements/{INDEX,game-catalog,game-development-experience,admin-tooling,game-rooms,platform-operations}.md`
- Modify: `docs/implementation/{INDEX,registry}.md`, `STATUS.md`, `CLAUDE.md` (*Current Phase*)

**Interfaces:**
- Produces: requirement prefixes `FR-SCAN`, `FR-RPRT` and `FR-SANC`, register items 01 to 13 of milestone M23.

- [ ] **Step 1: Check that the three new prefixes are free**

Run: `grep -rnE "FR-(SCAN|RPRT|SANC)-" docs/requirements docs/specs`
Expected: no output. If one is taken, choose another before writing anything.

- [ ] **Step 2: Write ADR-0027**

Decisions: any registered user may upload, with the limits in Global Constraints; separate scan workers with a queue in PostgreSQL; the scan is a signal; minified frontends are refused; reports pause and only people take down; uploads open after our own hostile-game test and reviews. *What this does not prove* says plainly that those reviews are not independent. It names the rejected approaches from design section 3.

- [ ] **Step 3: Write ADR-0028**

Decisions: the S3 API is the contract; SeaweedFS on a laptop and on one server, the provider's store in a cloud; one key per service; the contract test decides whether a store may be used. Record the figures of design section 10 and the four points that need care. The backup store is out of scope.

- [ ] **Step 4: Amend the requirements**

| Requirement | Change |
|---|---|
| `game-catalog.md` FR-GAME-014 | An update of a Verified game waits for review; the approved version and the badge stay |
| `game-catalog.md` FR-GAME-010 | "Becomes active" only after the scan, and after review for a catalogue game |
| `game-catalog.md` CON-003 | An administrator sets status through the administration page |
| `game-development-experience.md` FR-UPLOAD-001 | The page is "My games" |
| `game-development-experience.md` FR-UPLOAD-007, NFR-UPLOAD-001 | 64 MB for user uploads, 256 MB for official ones |
| `admin-tooling.md` FR-ADM-003, CON-003 | One small page, loopback only |
| `platform-operations.md` FR-JOB-006 | The sweep also closes rooms at their maximum life |
| `game-rooms.md` FR-LIFE-007 | Maximum room life of 24 hours, with the warning and the ending without a result |

New: `FR-SCAN-*` in `game-development-experience.md` (design sections 6, 7 and 9), `FR-RPRT-*` and `FR-SANC-*` in `admin-tooling.md` (section 8). Register the prefixes in `docs/requirements/INDEX.md`.

- [ ] **Step 5: Open the milestone in the register**

Add the thirteen items of Part 1 to `registry.md`, beside M22, each with Repo, Depends on, Read first, Satisfies and Done when. Add M23 to the milestone table in `docs/implementation/INDEX.md`, and correct the item count in `CLAUDE.md` if the check asks for it.

- [ ] **Step 6: Check and land**

Run: `python3 scripts/check-corpus.py`
Expected: `clean`, exit 0.

```bash
scripts/git-land.sh land --repo . --branch docs/m23-decisions --commit "docs: M23 opened, user game uploads decided (ADR-0027) and SeaweedFS behind the S3 contract (ADR-0028)"
```

### Task 2: A test store and the storage contract

**Files:**
- Create: `src/test/java/io/turnbase/platform/SeaweedFsContainer.java`
- Create: `src/test/java/io/turnbase/platform/upload/ObjectStoreContractIT.java`
- Create: `src/test/java/io/turnbase/platform/upload/SeaweedFsLimitsIT.java`

**Interfaces:**
- Produces: `public final class SeaweedFsContainer extends GenericContainer<SeaweedFsContainer>` with `public static final String IMAGE`, `SeaweedFsContainer()`, `SeaweedFsContainer withDataTmpfs(int megabytes)`, `String getS3URL()`, `String getUserName()`, `String getPassword()`. The user has every right, like the MinIO root user it replaces.
- Server arguments, used again in Tasks 5 and 6: `server -dir=/data -s3 -s3.config=<file> -ip=127.0.0.1 -ip.bind=127.0.0.1 -s3.ip.bind=0.0.0.0 -s3.port.iceberg=0 -s3.port.lance=0 -master.telemetry=false -master.volumeSizeLimitMB=1024 -volume.max=20`. Ready when `GET /healthz` on port 8333 answers 200.

- [ ] **Step 1: Write the contract test**

It uses the AWS SDK only, never a SeaweedFS call. By default it starts `SeaweedFsContainer`; when `OBJECT_STORE_CONTRACT_ENDPOINT` is set it uses that and `..._BUCKET`, `..._REGION`, `..._ACCESS_KEY`, `..._SECRET_KEY` instead. Keys go under a random prefix that is deleted at the end.

| Test | Asserts |
|---|---|
| `aSignedUploadIsAccepted` | PUT with signed `Content-Length`, `x-amz-checksum-sha256`, `If-None-Match: *` gives 200 and the same bytes come back |
| `aSignedUploadOfAnotherSizeIsRefused` | status 403 or 400, `headObject` gives `NoSuchKeyException` |
| `aSignedUploadWithOtherBytesIsRefused` | status 4xx, no object |
| `aSecondUploadToTheSameKeyIsRefused` | status 412, the first bytes remain |
| `anExpiredSignatureIsRefused` | signed for 1 second, sent after 3: status 403 |
| `aRequestWithoutAKeyIsRefused` | GET, PUT and list give 403 |
| `aBrowserFromTheAllowedSiteMayUploadAndNoOther` | preflight from the allowed origin names it in `Access-Control-Allow-Origin`; from `https://evil.example` the header is absent |
| `listingReturnsEveryKeyOfAPrefix` | 1,100 keys written, 1,100 listed through the paginator, none of another prefix |
| `aMissingObjectIsNotFound` | `NoSuchKeyException`, not access denied |

- [ ] **Step 2: Write the limits test (SeaweedFS only)**

| Test | Asserts |
|---|---|
| `dataSurvivesAHardKill` | write, `SIGKILL`, start again, same bytes |
| `aKillDuringAnUploadLeavesNoFile` | 100 MB upload cut off by `SIGKILL`; after a start `headObject` gives `NoSuchKeyException` |
| `aFullDiskRefusesUploadsAndKeepsReading` | 300 MB data disk, 50 MB objects until one fails; the failure is an exception and the first object still reads back |
| `aLargeUploadFitsIn512MegabytesOfMemory` | container limited to 512 MB, 256 MB upload, still running, `OOMKilled` false |

- [ ] **Step 3: Run them and see them fail**

Run: the command above with `ObjectStoreContractIT,SeaweedFsLimitsIT`
Expected: a compile error, `SeaweedFsContainer` does not exist.

- [ ] **Step 4: Implement `SeaweedFsContainer`**

The identity file is copied into the container before it starts. A hard kill uses `getDockerClient().killContainerCmd` and `startContainerCmd`; the mapped port may change, so `getS3URL()` reads it each time.

- [ ] **Step 5: Run them again**

Run: the command of Step 3. Expected: all 13 pass.

- [ ] **Step 6: Commit**

```bash
git add src/test/java && git commit -m "test: a contract every object store must meet, passing on SeaweedFS"
```

### Task 3: A public address for signed URLs, and the new areas

**Files:**
- Modify: `src/main/java/io/turnbase/platform/upload/{ArtifactStoreProperties,ArtifactStoreConfig,ObjectKeys}.java`
- Modify: `src/main/resources/application.yml` (`turnbase.artifact-store`)
- Test: `src/test/java/io/turnbase/platform/upload/ArtifactStoreConfigTest.java`, `ObjectKeysTest.java` (create if absent); `UploadSlotCleanupJobIT.java` and `VersionUploadControllerIT.java` follow the changes

**Interfaces:**
- Produces: `record ArtifactStoreProperties(String endpoint, String publicEndpoint, String bucket, String region, String accessKey, String secretKey)`; setting `turnbase.artifact-store.public-endpoint: ${TURNBASE_ARTIFACT_STORE_PUBLIC_ENDPOINT:${turnbase.artifact-store.endpoint}}`.
- `ObjectKeys.bundle` gives `incoming/{gameId}/{version}/bundle.zip`, `unpackedPrefix` is renamed `publishedPrefix` and `unpacked` is renamed `published`, giving `published/{gameId}/{version}/`; `artifacts/` stays. M23-06 changes `incoming/` to one key per upload.

- [ ] **Step 1: Write the failing tests**

```java
@Test
void signedUrlsNameThePublicAddress() {
  var properties = new ArtifactStoreProperties(
      "http://object-store:8333", "https://upload.example.test", "b", "us-east-1", "k", "s");
  URL url = presignPut(new ArtifactStoreConfig().artifactStorePresigner(properties), "incoming/x");
  assertThat(url.getHost()).isEqualTo("upload.example.test");
  assertThat(url.getPath()).isEqualTo("/b/incoming/x");
}

@Test
void eachAreaHasItsOwnPrefix() {
  assertThat(ObjectKeys.bundle(GAME, "1.0.0")).isEqualTo("incoming/" + GAME + "/1.0.0/bundle.zip");
  assertThat(ObjectKeys.published(GAME, "1.0.0", "index.html")).isEqualTo("published/" + GAME + "/1.0.0/index.html");
  assertThat(ObjectKeys.backendJar(GAME, "1.0.0")).isEqualTo("artifacts/" + GAME + "/1.0.0/backend.jar");
}
```

- [ ] **Step 2: Run them and see them fail**

Run: `./mvnw -q test -Dtest='ArtifactStoreConfigTest,ObjectKeysTest'`. Expected: compile errors.

- [ ] **Step 3: Implement**

Only the presigner uses `publicEndpoint`; the client keeps `endpoint`.

- [ ] **Step 4: Run the unit tests and the upload tests**

Run: `./mvnw -q spotless:apply verify`, then the integration command with `*Upload*IT,*Asset*IT`. Expected: both pass.

- [ ] **Step 5: Commit**

```bash
git add src && git commit -m "feat: signed upload URLs use a public address, and each storage area has its own prefix"
```

### Task 4: Every test on the new store

**Files:**
- Modify: `src/test/java/io/turnbase/platform/PostgresIntegrationTest.java` and the 51 other test files that name `MINIO`
- Modify: `pom.xml` (remove `testcontainers-minio`)
- In `turnbase-game-host`: create `src/test/java/io/turnbase/gamehost/artifact/SeaweedFsContainer.java`; modify `S3ArtifactStoreIT.java`, `pom.xml`

**Interfaces:**
- Consumes: `SeaweedFsContainer` (Task 2).
- Produces: `protected static final SeaweedFsContainer OBJECT_STORE` in `PostgresIntegrationTest`, in place of `MINIO`.

- [ ] **Step 1: Add the failing Game Host tests**

In `S3ArtifactStoreIT`, with a key whose rights are exactly `Read:<bucket>/artifacts/*` and `List:<bucket>/artifacts/*`:

| Test | Asserts |
|---|---|
| `downloadsWithAReadOnlyKey` | the bytes arrive |
| `aMissingJarIsReportedAsMissingWithAReadOnlyKey` | `ArtifactNotFoundException`. Without the List right the store answers "access denied", which would look like a broken setup |
| `theReadOnlyKeyReachesNothingElse` | reading `incoming/x`, writing and deleting under `artifacts/` are each refused with 403, and the object is still there |

- [ ] **Step 2: Replace the container in both repositories**

Rename `MINIO` to `OBJECT_STORE` and remove both `testcontainers-minio` dependencies.

- [ ] **Step 3: Check nothing is left**

Run: `grep -rniE "MinIOContainer|testcontainers-minio" --include=*.java --include=pom.xml . ../turnbase-game-host`
Expected: no output.

- [ ] **Step 4: Run both full suites**

Run: `./mvnw spotless:apply verify -Pintegration` in each repository, one after the other, since both use most of this computer's memory. Expected: `BUILD SUCCESS`, with no fewer tests than before.

- [ ] **Step 5: Commit in both repositories**

```bash
git commit -am "test: integration tests run on SeaweedFS"
```

### Task 5: The local stack on SeaweedFS, with a key per service

**Files:**
- Create: `deploy/compose/object-store/{start.sh,init.sh,test.sh}`; delete `deploy/compose/minio/`
- Modify: `deploy/compose/docker-compose.yml`, `docker-compose.backup.yml`, `.env.example`, `e2e-smoke.sh`, `deploy/backup/test/round-trip.sh`
- Modify: `src/main/java/io/turnbase/platform/seed/GameBundleSeeder.java`, the message in `ArtifactBucketReadinessCheck.java`
- Modify in `turnbase`: `scripts/{failure-drills.mjs,recovery-test.mjs,lib/stack.mjs}`, `loadtest/compose/docker-compose.churn.yml`
- Test: `ObjectStoreCredentialScopeTest.java`, `src/test/java/io/turnbase/platform/seed/SeedDataIT.java`

**Interfaces:**
- Consumes: the server arguments of Task 2, `TURNBASE_ARTIFACT_STORE_PUBLIC_ENDPOINT` of Task 3.
- Produces: services `object-store` and `object-store-init`, volume `object-store-data`, S3 on port 8333 inside and `127.0.0.1:9000` on the host; no console port.

| Variable | Holder |
|---|---|
| `OBJECT_STORE_ADMIN_ACCESS_KEY`, `OBJECT_STORE_ADMIN_SECRET_KEY` | the store and its init step only |
| `TURNBASE_ARTIFACT_STORE_ACCESS_KEY`, `..._SECRET_KEY` | platform: `Read`, `Write`, `List` on the bucket. M23-04 narrows it |
| `TURNBASE_GAMEHOST_ARTIFACT_STORE_ACCESS_KEY`, `..._SECRET_KEY` | Game Host: `Read` on `artifacts/*`. It never lists, and a missing file is reported as missing without `List` |

- [ ] **Step 1: Write the failing checks**

`ObjectStoreCredentialScopeTest` asserts on the Compose file: only the two store services name `OBJECT_STORE_ADMIN_`; the `gamehost` service names `TURNBASE_GAMEHOST_ARTIFACT_STORE_ACCESS_KEY` and not the platform's; the arguments contain `-ip.bind=127.0.0.1`, `-master.telemetry=false`, `-s3.port.iceberg=0` and `-s3.port.lance=0`.

`object-store/test.sh` starts the store alone as a Compose project of its own, removes it at the end, and checks:

| Check | Expected |
|---|---|
| Connect from a second container to 8080, 8888, 9333, 18080, 18888, 19333, 8181, 9101 | refused |
| Connect to 8333 | open; a list without a key and with an unknown key is refused |
| Create an identity over port 18333 without a signing key | `Unauthenticated` |
| Game Host key: read `artifacts/x`; read `incoming/x`; write and delete `artifacts/x` | yes; no; no; no |
| Secret containing `"`, then one containing `\` | the store exits non-zero; its log names the variable and does not print the value |
| `init.sh` run twice | both succeed |

- [ ] **Step 2: Run them and see them fail**

Run: `./mvnw -q test -Dtest=ObjectStoreCredentialScopeTest; deploy/compose/object-store/test.sh`. Expected: both fail.

- [ ] **Step 3: Write `start.sh`, `init.sh` and the Compose services**

`start.sh` refuses empty values and any that contain `"`, `\` or a control character, writes the identity file to a tmpfs with mode 0400 owned by `seaweed`, and ends in `exec /entrypoint.sh server` with the arguments of Task 2 and `-volume.minFreeSpace=${OBJECT_STORE_MIN_FREE:-2GiB}`. That limit makes uploads stop while PostgreSQL still has room on the same disk. `init.sh` runs `mc mb --ignore-existing`, then `mc cors set` with `TURNBASE_PLATFORM_ORIGIN`, method `PUT`, headers `content-type`, `x-amz-checksum-sha256` and `if-none-match`. The store gets a 512 MB limit and a health check on `/healthz`. The local public address is `http://localhost:9000`.

- [ ] **Step 4: Tell the owner of an old stack**

The seeder skips a game that has an active version, so after this change an old stack would list games whose files are missing. Failing test first, in `SeedDataIT`: `aGameWhoseFilesAreMissingIsReported`. Given an active version whose `artifacts/.../backend.jar` is absent, the seeder logs one ERROR with the game ID, version and `local-environment.md`, and startup continues. Implement it with `ArtifactStore.sizeOf`.

- [ ] **Step 5: Change the names everywhere else**

Run: `grep -rniE "minio" deploy/compose deploy/backup ../scripts ../loadtest/compose`
Expected: only the backup store (`docker-compose.backup-store.yml`, `backup-store/`, its part of `round-trip.sh`) and `pgsty/mc`, which stays the command-line tool.

- [ ] **Step 6: Run the checks and a whole stack**

Run, in this order:

| Command | Expected |
|---|---|
| `./mvnw -q verify` | passes |
| `deploy/compose/object-store/test.sh` | every check passes |
| `deploy/compose/e2e-smoke.sh` | passes |
| `node scripts/failure-drills.mjs storage-stop` in `turnbase` | the drill passes |
| `node scripts/recovery-test.mjs` in `turnbase` | passes |
| `deploy/backup/test/round-trip.sh` | the restored games are playable |

The last four each start a full stack, so they run one at a time. None uses the project named `compose`, which is the owner's.

- [ ] **Step 7: Commit**

```bash
git add -A deploy src && git commit -m "feat: SeaweedFS stores the games, and the Game Host can only read what it runs"
```

The `turnbase` part goes on a branch of its own and lands in Task 7.

### Task 6: The Helm chart

**Files:**
- Rename in `deploy/helm/turnbase/templates/`: `minio-{init-job,pvc,secret,service,statefulset}.yaml` to `object-store-*.yaml`; delete `minio-policy-configmap.yaml`
- Modify: `gamehost-{configmap,secret}.yaml`, `platform-secret.yaml`, `_helpers.tpl`, `observability/exporters.yaml`, `Chart.yaml`, `values.yaml`, `values-hosted.example.yaml`, `values-local.secrets.example.yaml`
- Modify: `deploy/helm/test/{render-test.sh,values-secrets.yaml}`; in `turnbase`: `loadtest/install.sh`
- Test: `render-test.sh`, `ObjectStoreCredentialScopeTest.java`

**Interfaces:**
- Consumes: `start.sh` and `init.sh` of Task 5, copied into the chart's `files/`; the render test fails when the copies differ.
- Produces: values `objectStore.{enabled,image,bucket,publicEndpoint,existingSecret,adminAccessKey,adminSecretKey,appAccessKey,appSecretKey,gamehostAccessKey,gamehostSecretKey,external.{endpoint,region}}`.

- [ ] **Step 1: Change the render test first**

It expects: `http://tb-object-store:8333"`; `name: tb-object-store-init-1`; no `minio` anywhere in the output; the Game Host's secret carrying `gamehostAccessKey` and not `appAccessKey`; a refusal naming `objectStore.external.endpoint` when `objectStore.enabled=false` without one; a refusal naming `objectStore.gamehostAccessKey` when it is unset; the server arguments of Task 2 in the StatefulSet, and a Service that names port 8333 only.

- [ ] **Step 2: Run it and see it fail**

Run: `deploy/helm/test/render-test.sh`. Expected: the first `object-store` expectation fails.

- [ ] **Step 3: Change the chart, then run it again**

Run: `deploy/helm/test/render-test.sh` and `./mvnw -q test -Dtest=ObjectStoreCredentialScopeTest`. Expected: both pass.

- [ ] **Step 4: Commit and land the platform and the Game Host**

```bash
git add -A deploy src && git commit -m "feat: the chart runs SeaweedFS with a key per service"
```

Land each with `scripts/git-land.sh land --repo <repo> --branch feat/m23-object-store` and wait for its CI.

### Task 7: Documents, and closing the item

**Files:**
- Modify: `docs/specs/deployment/{local-environment,secrets-and-configuration,hosted-environment,failure-drills}.md`, `docs/specs/game-host/game-host-internals.md`, `docs/specs/manifest/bundle-format.md` (§5.1, §7), `docs/specs/api-design/file-uploads.md`, `docs/specs/flows/08-upload-to-play.md`, `docs/specs/game-frontend/game-asset-serving.md`, `docs/requirements/{platform-architecture,platform-operations}.md`, `docs/implementation/{conventions,registry}.md`, `docs/reliability.md`, `STATUS.md`, `.claude/skills/run-turnbase/SKILL.md`, `turnbase-platform/CLAUDE.md`

- [ ] **Step 1: Write what changed**

`local-environment.md` gets the new services, ports and variables, and a short section for an existing stack: either start afresh with `docker compose down -v`, which deletes its data, or copy the old files with three `mc mirror` commands (`bundles/` to `incoming/`, `unpacked/` to `published/`, `artifacts/` to `artifacts/`). `reliability.md` says that the store is a single copy, what a full disk does, and that space returns only after a clean-up run.

- [ ] **Step 2: Try the copy**

On a throwaway project: seed with the previous version, copy, start the new one, play a Tic-Tac-Toe move. Expected: the game starts and the seeder logs no ERROR.

- [ ] **Step 3: Check that only history and the backup store name MinIO**

Run: `grep -rliE "minio" docs --include=*.md | grep -vE "archive/|reviews/|incidents/|superpowers/|decisions/"`
Expected: only files that describe the backup store.

- [ ] **Step 4: Check, bump and land**

Run: `python3 scripts/check-corpus.py`. Expected: `clean`.

```bash
scripts/git-land.sh land --repo . --branch docs/m23-object-store --commit "docs: M23-02 done, SeaweedFS stores the games with a key per service; platform and game-host refs bumped"
```

---

# Part 3: steps for M23-03

All of it is in `turnbase-sdk`'s `bundle-validator`, package `io.turnbase.bundle.scan`, on branch `feat/content-scan`. The command is a shaded JAR of that module, not a module of its own.

### Task 8: The rule file and the report

- `scan/rules.json`: a `version`, and per rule an id (`TB-FI`, `TB-MF`, `TB-BE`, `TB-FE`, `TB-LB`), an outcome (`FAIL`, `REVIEW`, `INFO`), what it finds, the reason, the fix and an example. `ScanRules` loads it.
- Produces: `ContentScanner.scan(...) -> ScanReport` (findings and rules version), `ScanFinding`, `Outcome`.
- Test: `ContentScannerTest.everyRuleHasBothKindsOfTest` fails when a rule lacks a test that hits it or an honest example that does not.

### Task 9: The scanners

- `FileScan` (file types and names), `BackendScan` (class files, including names built at run time), `FrontendScan` with `ScriptScan`, `MinifiedCheck`, `HiddenLogic`, `OutsideAddress` and `KnownLibraries`.
- Four manifest keys: `ageRating`, `contentWarnings`, `license`, `assetCredits`. Optional in the schema, required by the scan.
- Check: both official games pass; the hostile test game does not.

### Task 10: `turnbase-check.jar`, the guidelines and the harness

- `CheckCommand`: exit 0 on a pass, 1 on a FAIL, 2 on wrong use. Text from a bundle is printed without control characters.
- `--guidelines` writes `docs/game-guidelines.md`; `GuidelinesTest` fails when the file is out of date.
- The harness prints the findings and still launches the game.

### Task 11: The games, documents, and closing the item

- Both games build without `--minify` and declare the four manifest keys. The released 0.1.0 validator must still accept them, because the platform uses it until 0.2.0 is released.
- `bundle-format.md`, `manifest-schema.md`, `test-harness.md`, the SDK's `README.md` and `ARCHITECTURE.md`.
- CI green on three repositories, refs bumped, `check-corpus.py` clean.

---

# Part 4: steps for M23-04

### Task 12: `BundleCheck`, one check for the SDK and the platform (owner's decision, 2026-12-26)

- `turnbase-sdk`, `io.turnbase.bundle.scan.BundleCheck`: size, then validity, then the content rules, with one `Result.passed()`. `turnbase-check.jar`, the harness and the scan worker all call `run(bundle, limits, upload)`.
- The limits are part of the check, not settings: `Limits.USER_GAME` (64 MB, 256 MB unpacked) and `Limits.OFFICIAL_GAME` (256 MB, 1 GB unpacked). The platform's `turnbase.uploads.max-*` keys for archives go away when the worker is built, and `bundle-format.md` section 2.3 and section 8 with them.
- `Upload` carries what only the platform knows: the supported SDK versions, the announced version, and whether the game may use `runtime: "jvm"`. Without it the result names what was not checked.
- `CheckedBundles`, bundles with a known result, are published as the module's `tests` JAR. The worker's test must get the same results.
- Release `turnbase-sdk` 0.2.0. The platform moves to it together with the worker.

### Task 13: The contract (owner's decision, 2026-12-27: a stateless worker in a repository of its own)

- `scanworker.proto` and `platform-scanworker-protocol.md` in `docs/specs/internal-grpc/`; the copy and its stub test in `turnbase-common`; `sync-proto.sh` covers both contracts.
- `turnbase-common` 0.2.0 is tagged by the owner. Until then the consumers build against a local install.

### Task 14: `turnbase-scan-worker`

- Plain Java 21 with gRPC, the health service and `bundle-validator`. No Spring, no database, no storage key.
- `ScanService` (one scan at a time, busy is `RESOURCE_EXHAUSTED`), `BundleLinks` (download with a size limit, upload), `Watchdog` (ends the process when a scan runs too long), `PublishedFiles` (which files the browser may load).
- Tests: the same results as `CheckedBundles`; a second scan is refused; a passed bundle is stored file by file; a file the platform did not ask about is never sent; a download over the limit stops; the watchdog fires; the health service answers.
- Image: read-only disk, no capabilities, a bounded heap, and exit on an out-of-memory error.

### Task 15: The queue in the platform

- Migration: `game_scan`, the statuses `QUEUED` and `READY`, `game_version.backend_sha256`, `app_user.last_upload_scan_at`.
- `ScanQueue` with `add`, `takeNext`, `extend`, `complete`, `retry`. Tests against PostgreSQL: two instances never get the same scan; a lost lease cannot complete; the third used-up attempt ends the scan; a refused call gives the attempt back.

### Task 16: The platform calls the worker

- `ScanDispatcher` and `ScanWorkerClient`; `WorkerAnswerCheck` (counts, sizes, paths, long texts); one signed link per file; the bundle is copied to `accepted/`; the existing activation follows.
- `BundleValidationService`, the unpacking in `PublicationService` and the archive limits in `turnbase.uploads.*` go away. `turnbase-sdk` moves to 0.2.0.

### Task 17: Running it

- Compose and chart: the worker, its network rules, the backup's read-only key, restore with the administrator key. Official games are seeded through the workers.
- Metrics, the two alerts and their runbook pages. Documents, CI green, refs bumped. Then a fresh review of the whole item.
