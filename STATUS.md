## Last Session Summary

**Date:** 2026-12-23 (session 305): **`IMP-M22-13` done: OpenTofu templates for one small server at OVHcloud. Nothing was ordered or applied.** The owner postponed the deployment itself.

- **Decision** ([ADR-0024](docs/decisions/0024-single-server-on-ovhcloud.md)): a test for friends and family runs on one server with Docker Compose. The Helm chart stays the production-oriented profile.
- **Templates** (`turnbase-platform/deploy/tofu/`): one VPS, DNS for two domains, a private backup bucket. The server and the bucket refuse to be destroyed; the state file is encrypted.
- **Checked** in the pipeline without credentials, against a mocked provider. Ten deliberate breakages were each caught.
- **Not shown:** that OVHcloud accepts the order, its plan names and the permissions. Only a real apply shows that.

## Current State

- **Phase 1; M22 open** with its game-sandbox part. M0–M21 are archived (244 items). The repositories are public and `0.1.0` of common and sdk is released.
- **Official games only.** No public upload opens before `IMP-M22-08` (independent review).
- **gVisor** is pinned at 20261214.0. Update it when a release is built with Go 1.27.5 or later.
- **Known noise, not failures:** Jackson 3 deprecations (`asText()`, `isTextual()`) in about ten platform classes.

## Next Priorities

- **`IMP-M22-06`** (gVisor's own metrics and runtime monitoring) is the open item that needs no cloud.
- **Postponed by the owner, do not start:** the deployment. It still lacks the server's setup, a Compose file fit for the internet, a deployment command, the backup job and a tested restore. `IMP-M22-05` waits for it, and `IMP-M22-08` for `IMP-M22-05`.
- Then Phase C (`docs/specs/backlog.md` *Load-test findings*).

[`conventions.md`](docs/implementation/conventions.md) applies to every item and is not repeated in read-lists.
