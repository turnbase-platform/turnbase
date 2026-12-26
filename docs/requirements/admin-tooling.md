# Admin Tooling Requirements

## Related API Specifications

- [ADR-0027](../decisions/0027-user-game-uploads.md) — why reports pause a game and only people take one down (FR-RPRT-\*, FR-SANC-\*)
- [admin-rest-api.md](../specs/api-design/admin-rest-api.md) — the admin REST surface: HTTP Basic
  auth, official-game creation and upload, the review queue (implements FR-ADM-001…003,
  FR-REV-001…006, FR-OFF-001…002, NFR-AUD-001, NFR-CRED-001)

## Stakeholders

| Role | Description |
|------|-------------|
| Platform operator | TurnBase staff with SSH access to the host machine; the sole user of admin tooling |
| Game developer | Community member who uploads games; affected by review decisions and notifications |
| Player | Affected indirectly by which games appear in the public catalog |

## Functional Requirements

### Admin API Access

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-ADM-001 | Internal-only port | The admin API is served on a separate HTTP port bound exclusively to `localhost`. It is never exposed on the internet-facing network interface. | Must |
| FR-ADM-002 | Basic auth protection | All admin endpoints require HTTP Basic Authentication. Credentials are static and configured via environment variables at deploy time. | Must |
| FR-ADM-003 | One small administration page | One page covers the review queue, reports, games, users and the log. It is served on a loopback address only, reached through an SSH tunnel, and is never part of the public site. Its requests carry a custom header and are refused from any other origin. Text written by a developer is shown as plain text. Metrics stay in Grafana. Built by `IMP-M23-10`; until then the admin API is used directly. | Must |
| FR-ADM-004 | Reviewer accounts | An operator can mark an ordinary account as a reviewer. It can host a room with a version that is waiting for review. | Must |

### Game Badge Model

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-BADGE-001 | Three-state badge | Every game in the system carries exactly one badge: **Official**, **Verified**, or **Unverified**. A game cannot hold more than one badge simultaneously. | Must |
| FR-BADGE-002 | Official badge | Assigned to games uploaded directly by a platform operator. Indicates the game is first-party TurnBase content. Cannot be assigned to community-uploaded games. | Must |
| FR-BADGE-003 | Verified badge | Assigned to a community-uploaded game that has passed admin review and is approved for the public catalog. | Must |
| FR-BADGE-004 | Unverified badge | Default badge for community-uploaded games that have not been approved. Unverified games are private: they do not appear in the public catalog. | Must |

### Game Review Queue

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-REV-001 | Pending state on submission | When a game developer submits their game for public review, the game enters a **pending review** state and is added to the admin review queue. The game remains private (Unverified) during review. | Must |
| FR-REV-002 | List pending games | Admin can retrieve a list of all games currently in the pending review queue, ordered by submission date ascending (oldest first). | Must |
| FR-REV-003 | View game details | Admin can retrieve full details of any game: name, description, developer, upload date, bundle metadata, and current badge/state. | Must |
| FR-REV-004 | Approve game | Admin can approve a pending game. Approval transitions the game to the **Verified** badge and makes it publicly visible in the catalog. The developer receives a platform notification informing them of approval. | Must |
| FR-REV-005 | Reject game | Admin can reject a pending game, supplying a plain-text rejection reason. The game remains private (Unverified) and does not enter the public catalog. The developer receives a platform notification containing the rejection reason. | Must |
| FR-REV-006 | Rejection is non-destructive | Rejecting a game does not delete it. The developer retains ownership and the game remains in their library in its current private state. | Must |

### Official Game Management

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-OFF-001 | Upload official game | Admin can upload a game directly as an Official title. Official games bypass the review queue and are immediately publicly visible in the catalog upon upload. | Must |
| FR-OFF-002 | No review for official titles | Official games are never placed in the pending review queue, regardless of who triggers the upload mechanism. | Must |

### Private Game Behaviour

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-PRV-001 | Private game invisibility | An Unverified (private) game is not shown in the public game catalog or any search results to users other than the owner. | Must |
| FR-PRV-002 | Owner-only hosting | Only the game's owner may host a room for an Unverified game. No other player may start a session of a private game. | Must |
| FR-PRV-003 | Restricted joining | Rooms hosted for Unverified games are always private. Joining is restricted to players who are friends with the host or who have received an explicit invite link. | Must |
| FR-PRV-004 | Public submission | The owner of an Unverified game may submit it for public review at any time, transitioning it to the pending review state. | Must |

### Reports

Decided in [ADR-0027](../decisions/0027-user-game-uploads.md). Built by `IMP-M23-08`.

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-RPRT-001 | Report a game | A registered user can report a game from its page and from the room, choosing a reason and adding text if they wish. | Must |
| FR-RPRT-002 | Who may report | A report counts only from an account that is at least 14 days old (configurable, 0 locally) and has played that game. One user has at most one open report per game. | Must |
| FR-RPRT-003 | Reporter stays unknown | The owner of a game is never told who reported it, nor given anything that shows it. | Must |
| FR-RPRT-004 | Automatic pause | A game is paused when both hold: the weights of its reporters add up to at least 5, and the lower bound of the 95 % Wilson interval of reporters among the players of the last 30 days is at least 5 %. Both values are configuration. Reporters with weight 0 are left out. | Must |
| FR-RPRT-005 | Weight of a reporter | A reporter starts at weight 1. Reports that a reviewer upholds raise it to at most 2, and dismissed ones lower it to 0 at the least. | Must |
| FR-RPRT-006 | A pause is mild | A paused game leaves the catalogue and opens no new rooms. Running rooms finish. Only a person can take a game down. | Must |
| FR-RPRT-007 | Protection after dismissal | When a reviewer dismisses the reports on a version, that version cannot be paused automatically for 30 days. A new version is not protected. | Must |
| FR-RPRT-008 | Urgent reasons | The first report of a game opens a case for a person. "Security" and "illegal content" go to the top of the list and raise an alert at once, whatever the numbers. | Must |
| FR-RPRT-009 | Signs of a campaign | A sudden burst of reports, or reporters who are friends with each other or new to the game, is shown to the reviewer and decides nothing. | Must |
| FR-RPRT-010 | Who played | The platform keeps, per player and game, when they first and last started it. The rows are deleted with the account. | Must |

### Sanctions

Built by `IMP-M23-09`.

| ID | Title | Description | Priority |
|----|-------|-------------|----------|
| FR-SANC-001 | Pause and resume | An operator can pause and resume a game. | Must |
| FR-SANC-002 | Take down | An operator can take down a version or a whole game: no new rooms, running rooms end at once with a clear message, and its files are no longer served. | Must |
| FR-SANC-003 | Block uploads | An operator can block an account from uploading, for a period or for good. Its existing games stay. | Must |
| FR-SANC-004 | Ban | An operator can ban an account: it is signed out everywhere, its rooms close, and its games are taken down unless the operator says otherwise. | Must |
| FR-SANC-005 | Refused everywhere | A disabled version is refused when a room is created, when a game starts and when its files are requested. | Must |
| FR-SANC-006 | A reason and a log | Every sanction needs a reason and is written to a log that the application cannot change or delete. | Must |
| FR-SANC-007 | Tell the owner | The owner is told which rule applied and what was decided. | Must |
| FR-SANC-008 | One appeal | The owner can appeal each decision once, from "My games". | Must |

## Non-Functional Requirements

| ID | Category | Description | Target | Priority |
|----|----------|-------------|--------|----------|
| NFR-SEC-001 | Security | The admin port must not be reachable from outside the host machine. Verified by network configuration (firewall / binding to `127.0.0.1`). | Zero external reachability | Must |
| NFR-AUD-001 | Auditability | Every admin action (approve, reject, official upload) is written to the structured application log with the action type, target game ID, and timestamp. | 100% of mutating admin actions logged | Must |
| NFR-CRED-001 | Credential hygiene | Admin credentials must never appear in logs, stack traces, or error responses. | Zero credential leaks in output | Must |

## Constraints

| ID | Description |
|----|-------------|
| CON-001 | The admin API is implemented within the Platform Monolith and exposed on a separate management port (e.g. Spring Boot management port pattern). It is not a separate service. |
| CON-002 | Credentials are static strings supplied via environment variable at deploy time. No credential rotation mechanism is required at this stage. |
| CON-003 | The admin API is HTTP/JSON (same conventions as the public REST API). The administration page (FR-ADM-003) uses this API and adds no other way in. |

## Out of Scope

- Account moderation for anything but uploaded games
- Chat or message moderation
- Fine-grained admin role tiers (all operators have full access)
- Automatic judgement of pictures, sound or text in a game
- Game resubmission workflow after rejection (behaviour after rejection is left undefined for now)
- An administration page that is reachable from the internet

## Open Questions

- OQ-001: Can a developer resubmit a rejected game for another review attempt, or is rejection terminal? (deferred)
- OQ-002: **Resolved** (2026-12-26): yes, FR-SANC-001 and FR-SANC-002.
- OQ-003: Should the Unverified badge label be shown to the owner when they view their own game, to distinguish it from a Verified game? (UX detail, deferred to design phase)
