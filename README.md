# TurnBase

**TurnBase is a platform for playing turn-based multiplayer games online: open a room, invite friends, take your turn.
It is also an SDK, so developers can write a game once and publish it to the catalog.**

It is a portfolio project about architecture, security and maintainability, and an experiment in building a whole
system with AI coding agents. How it was built is told in [`docs/how-it-was-built.md`](docs/how-it-was-built.md), and every claim
below links to the place it can be checked.

[![The game catalog, light](docs/assets/catalog-light.webp)](docs/assets/catalog-light.webp)

| The catalog, dark | A room before the game starts | A game in play |
|---|---|---|
| [![Catalog, dark](docs/assets/catalog-dark.webp)](docs/assets/catalog-dark.webp) | [![Room](docs/assets/room-light.webp)](docs/assets/room-light.webp) | [![Tic-Tac-Toe, light](docs/assets/game-light.webp)](docs/assets/game-light.webp) |

The pictures were captured from the local stack below ([what each one shows](docs/assets/INDEX.md)); the game view
also exists in [dark](docs/assets/game-dark.webp).

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>React 19 SPA"] -- "REST + STOMP/WebSocket" --> Platform["Platform Monolith<br/>Spring Boot 4, modular"]
    Browser -- "postMessage only" --> GameUI["Game frontend<br/>sandboxed iframe"]
    Platform -- gRPC --> Host["Game Host<br/>isolates every game"]
    Host -- "runs" --> Game["Game backend<br/>JAR on the SDK"]
    Platform --- PG[("PostgreSQL")]
    Platform --- Redis[("Redis")]
    Platform --- S3[("S3-compatible store<br/>game bundles")]
```

The platform knows nothing about any game: every game counts as untrusted. Game code runs isolated in a
separate service, each room in a [gVisor sandbox of its own](docs/decisions/0023-every-game-in-its-own-gvisor-sandbox.md). Game UIs run in sandboxed iframes that can only talk to the shell by `postMessage`. Where each part lives:
[`ARCHITECTURE.md`](ARCHITECTURE.md); the end-to-end journeys: [`docs/specs/flows/`](docs/specs/flows/INDEX.md);
the decisions and their reasons: [26 ADRs](docs/decisions/INDEX.md).

## Reliability

Failures were caused on purpose while two players were in a game. In every drill the game came back within 40 seconds, no earlier move was lost, and
nobody had to repair anything by hand. The pipeline destroys and restores a server for every change to the platform.

- **[Reliability](docs/reliability.md)**: what happens when each part fails, what data can be lost, how much it carries, and what has not been shown.
- **[Incident reports](docs/incidents/INDEX.md)**: six faults, why they happened, and what guards against them now.

## Repositories

| Repository | What it is |
|---|---|
| [`turnbase`](https://github.com/turnbase-platform/turnbase) | This repository: documentation, specifications, the build plan, and the submodules below |
| [`turnbase-platform`](turnbase-platform) | The Platform Monolith (Java 21, Spring Boot 4.1) |
| [`turnbase-game-host`](turnbase-game-host) | The Game Host: runs game backends isolated, one gVisor sandbox per room |
| [`turnbase-frontend`](turnbase-frontend) | The platform frontend (React 19, TypeScript, [Astryx](https://github.com/facebook/astryx)) |
| [`turnbase-sdk`](turnbase-sdk) | The public SDK: `TurnBaseGame`, the test harness, and the FE GDK |
| [`turnbase-common`](turnbase-common) | Internal shared library: the gRPC stubs |
| [`turnbase-game-tictactoe`](turnbase-game-tictactoe) | The first official game, and the template for yours |
| `turnbase-game-7wonders-duel` | The second official game: an unofficial implementation of *7 Wonders Duel*, with no original artwork (see below) |

## Quickstart

Prerequisites: an x86-64 machine, Docker with Compose v2, JDK 21, Node 22, `make`, `zip`. No account or token is needed. The first time takes about ten minutes.

```bash
git clone --recurse-submodules https://github.com/turnbase-platform/turnbase && cd turnbase

# The two games, which the stack puts in its catalog
scripts/seed-bundles.sh

# The two jars, then the four images
(cd turnbase-platform  && ./mvnw -q package -DskipTests)
(cd turnbase-game-host && ./mvnw -q package -DskipTests)
docker build -t turnbase/platform:dev  turnbase-platform
docker build -t turnbase/game-host:dev turnbase-game-host
docker build -t turnbase/game-sandbox:dev -f turnbase-game-host/sandbox/Dockerfile turnbase-game-host
docker build -t turnbase/frontend:dev  turnbase-frontend

# Only where Docker uses AppArmor (most Linux servers, not Docker Desktop)
sudo apparmor_parser -r turnbase-game-host/sandbox/apparmor

# Creates .env with local-only values, then starts everything
cd turnbase-platform && make up
```

Open <http://turnbase.localhost:8080> and sign in as `alice` (or `bob`, `carol`, `dave`) with the password
`password`. Create a Tic-Tac-Toe room, join it from a second browser profile as `bob`, mark ready, and start.

To watch it in Grafana (<http://localhost:3000>, user `admin`, password `GF_SECURITY_ADMIN_PASSWORD` from `deploy/compose/.env`), add the observability part:

```bash
cd deploy/compose
docker compose -f docker-compose.yml -f docker-compose.observability.yml up -d --wait
```

Details and troubleshooting: [`local-environment.md`](docs/specs/deployment/local-environment.md) §5.

## Write a game

A game is a Java 21 backend implementing `TurnBaseGame` plus any JavaScript-compiled frontend, packaged as a
bundle. The contract is in [`docs/specs/gdk-api/`](docs/specs/gdk-api/INDEX.md) and the manifest in
[`docs/specs/manifest/`](docs/specs/manifest/INDEX.md). Start from
[`turnbase-game-tictactoe`](turnbase-game-tictactoe), which depends only on the SDK and
ships tests that run against the harness with no platform at all.

The published coordinates ([ADR-0022](docs/decisions/0022-distribution-on-github.md)): Maven group
`io.github.turnbase-platform` (`turnbase-sdk`, `turnbase-harness`, …) from
`https://turnbase-platform.github.io/turnbase-sdk/maven/`, and the frontend GDK `@turnbase-platform/gdk` as a
tarball on the SDK's GitHub Release. No token or account is needed to read them. The current release is
[`0.1.0`](https://github.com/turnbase-platform/turnbase-sdk/releases/tag/v0.1.0).

## Status and roadmap

Phase 1, the implementation, is built: accounts, friends, rooms, chat, history, two games, the public SDK, a sandbox for every game, monitoring, and backups.
**There is no live instance.** The deployment to one small server is prepared and postponed
([ADR-0021](docs/decisions/0021-deployment-profiles.md), [ADR-0024](docs/decisions/0024-single-server-on-ovhcloud.md)). The catalog holds official games only: uploads by the
public stay closed until somebody independent has reviewed the sandbox.

[`STATUS.md`](STATUS.md) says where the work stands, [`registry.md`](docs/implementation/registry.md) lists the open items, and
[`backlog.md`](docs/specs/backlog.md) what the load tests left to do.

## Licence, credits, contributing

Apache-2.0, see [`LICENSE`](LICENSE). Fonts (Figtree, Pixelify Sans) are SIL OFL 1.1 and
[Astryx](https://github.com/facebook/astryx) is MIT.

*7 Wonders Duel* is a game by Antoine Bauza and Bruno Cathala, published by Repos Production. TurnBase's
implementation is an unofficial, independent project; it is not affiliated with or endorsed by them. It contains
no original artwork or rulebook text, and its licence covers the code only (see its `NOTICE`). The owner decided
to publish it on 2026-11-08 without a reply from the publisher.

Issues and security reports are welcome. Pull requests are not accepted for now.
