## Last Session Summary

**Date:** 2026-12-23 (session 304): **`IMP-M22-12` done: the Helm chart and the images fit a hosted environment, with no provider chosen.** The guide is [`hosted-environment.md`](docs/specs/deployment/hosted-environment.md).

- **Safe by default:** the images and the chart start the `production` profile. Before, every installation created `alice` and three other users with the password `password`.
- **External stores and secrets:** PostgreSQL, Redis and the object store can each be somebody else's, over TLS. Passwords can come from existing Kubernetes Secrets.
- **HTTPS:** the ingress takes certificates and annotations, and an `http` origin is refused outside `local`.
- **Two faults behind a proxy, fixed:** all users shared one address in the rate limits; and the WebSocket handshake was answered 403 behind HTTPS, so no game could have been played.
- **Checked** on a local cluster (Kubernetes 1.37, Traefik, HTTPS, external PostgreSQL and Redis over TLS): a whole game with four users. That machine has no AppArmor, so the sandbox's AppArmor profile was off there.
- **Suggested, not decided by the owner:** OVHcloud, two VPS with k3s, for an invite-only demo; infrastructure code in OpenTofu.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **Design the deployment part of M22** (ADR-0021), the way M21 was planned: provider, OpenTofu, automated deployment, backups. It needs the owner's account and two domains. `IMP-M22-05` needs the environment it creates.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
