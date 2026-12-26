# API Design Specifications

This directory defines the TurnBase platform API design: conventions, protocols, and patterns for all client-server communication exposed by the Platform Monolith.

## Scope

These specifications cover the HTTP REST API, WebSocket protocol, and SSE channel consumed by the React frontend. Internal service-to-service communication (gRPC between Orchestration Service and Game Host) is defined in [../internal-grpc/](../internal-grpc/INDEX.md).

## Files

| File | Topic |
|------|-------|
| [rest-conventions.md](rest-conventions.md) | URL structure, HTTP methods, status codes, versioning and deprecation strategy, CORS/Origin policy and CSRF |
| [profile-rest-api.md](profile-rest-api.md) | Public profile REST surface: `GET /api/users/{username}` — the privacy-resolved envelope (owner, non-owner, private, guest, soft-deleted cases) every other profile-reading endpoint extends |
| [room-rest-api.md](room-rest-api.md) | Room membership REST surface: create, list, get, join, leave, invite-code resolution. In-room mutations are STOMP — see `room-websocket.md` |
| [catalog-rest-api.md](catalog-rest-api.md) | Public catalog REST surface: paginated game listing and single game detail, the Unverified-except-owner visibility rule, the 404/410 split for a game's detail page |
| [social-rest-api.md](social-rest-api.md) | Friend graph REST surface: username search, send/accept/cancel/decline a friend request, friend list, unfriend, the `relationshipState` extension to the profile response |
| [room-invitation-rest-api.md](room-invitation-rest-api.md) | Friends-only platform room invitation REST surface: send, decline — acceptance is the ordinary room-join endpoint, not a route of its own |
| [oauth-rest-api.md](oauth-rest-api.md) | Google OAuth REST surface: the consent-redirect and callback routes, the pending-registration cookie and JSON endpoints, the FR-AUTH-016 collision-challenge-and-link endpoint |
| [history-rest-api.md](history-rest-api.md) | Game history REST surface: `GET /api/users/{username}/history` — the paginated, searchable, privacy-resolved Profile History Tab content |
| [statistics-rest-api.md](statistics-rest-api.md) | Per-game statistics REST surface: `completedSessionCount` on game detail, `GET /api/users/{username}/statistics` — the privacy-resolved profile stats |
| [pagination-filtering-sorting.md](pagination-filtering-sorting.md) | List endpoint conventions: pagination, filtering, sorting |
| [error-handling.md](error-handling.md) | RFC 9457 Problem Details, `@ControllerAdvice`, error taxonomy |
| [file-uploads.md](file-uploads.md) | Pre-signed URL upload flow for game bundles |
| [admin-rest-api.md](admin-rest-api.md) | Admin API on the management-port listener: game-row creation, the official-upload mirror of the file-uploads.md flow, and the review queue (approve/reject) |
| [websocket.md](websocket.md) | STOMP-over-WebSocket: topics, authentication, message envelope — **and the game session protocol**: effect delivery destinations, game event catalogue, `resync`-based catch-up, action-send authorization |
| [room-websocket.md](room-websocket.md) | Room WebSocket protocol: room affinity, lobby event catalogue, command catalogue, authorization |
| [room-chat-websocket.md](room-chat-websocket.md) | Room chat WebSocket protocol: CHAT_MESSAGE event, SEND_CHAT_MESSAGE command, spectator exclusion |
| [sse-notifications.md](sse-notifications.md) | Server-Sent Events for platform notifications |
| [notification-rest-api.md](notification-rest-api.md) | Notification center REST surface: list, unread count, mark read, mark all read, delete |
| [rate-limiting.md](rate-limiting.md) | Abuse controls: HTTP tiers (Redis), account-minting tier, **WebSocket frame tier** (pod-local), client-IP derivation, per-env configurability |
| [input-validation.md](input-validation.md) | Canonicalization, field catalogue (incl. confusable-safe usernames), size limits, `CHANGE_PARAMETERS` whitelist, output encoding |
| [openapi-documentation.md](openapi-documentation.md) | SpringDoc OpenAPI 3.x, Swagger UI, deprecation markers |

## Key Decisions

- No URL versioning — evolution via new routes + `Deprecation`/`Sunset` headers (RFC 8594)
- RFC 9457 Problem Details for all error responses
- Offset-based 1-indexed pagination with typed query param filtering backed by hand-written `JdbcClient` SQL (no JPA/Hibernate anywhere in `turnbase-platform`)
- Pre-signed URL flow for game bundle uploads (SeaweedFS locally and in tests, a provider's S3 store in the cloud)
- Single multiplexed STOMP-over-WebSocket per client for game and lobby real-time events
- Game effects are routed by destination, not filtered on the client: `broadcast` → session topic, `send_to_team` → membership-validated team topic, `send_to_player` → per-user queue (NFR-SEC-002)
- A client attaching to a game session catches up by asking the **game backend** for its current view (read-only `resync`), not by replaying a platform-held effect journal
- Separate SSE stream per authenticated user for platform notifications
- Rate-limit locality follows the same affinity argument as effect fan-out: **HTTP tiers are Redis-backed** (pre-auth, IP-keyed, any pod may serve them), **WebSocket buckets are pod-local** — room affinity pins a user's whole frame stream to one pod, so an in-JVM bucket is exact, and a Redis round trip per chat message and game action buys nothing
- Account creation is throttled by a **success-counting** IP bucket; the auth tier counts only failures, which is exactly why guest minting leaked past it
- `CHANGE_PARAMETERS` is a **whitelist** against the game manifest's declared parameter schema, not a size cap — the amplification vector is removed by construction
- The game log is the platform's **only** non-plain-text render surface, and its content comes from game code: the Markdown renderer runs with raw HTML disabled and no links
- CORS is default-deny and state-changing requests are **Origin-checked server-side** — CORS blocks reading a response, not sending the request, so it is not a CSRF defense on its own. Game frontends are cross-site by construction ([game-frontend/](../game-frontend/INDEX.md)), which is what keeps the `SameSite=Strict` model sound.
