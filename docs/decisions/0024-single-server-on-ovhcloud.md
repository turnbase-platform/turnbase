# ADR-0024: The first hosted deployment is one server at OVHcloud, described in OpenTofu

- **Status:** Accepted. Nothing is deployed: the owner postponed the deployment on 2026-12-23 and asked for the templates only
- **Date:** 2026-12-23
- **Deciders:** Project owner
- **Relates to:** [ADR-0021](0021-deployment-profiles.md) (this is its single-instance profile, hosted),
  [ADR-0007](0007-game-frontend-separate-domain.md), [ADR-0023](0023-every-game-in-its-own-gvisor-sandbox.md)
- **Ends:** the *AWS/EKS and Terraform* direction that [ADR-0001](0001-local-first-mvp-platform.md) §4 names as deferred
- **Executed by:** `IMP-M22-13` (this record and the templates)

## Context

The owner lives in the EU and wants friends and family to try the platform: few games at a time, invited people, a low fixed cost. The
production-oriented profile exists as a Helm chart that fits any Kubernetes (`IMP-M22-12`), and is far more machinery than this needs.

Two properties of the platform limit the choice. Every game runs in a gVisor sandbox that a launcher starts through Docker, so the
host must be an x86-64 machine that we control; a service that only runs containers does not offer that. And the platform and the games
need two registrable domains (ADR-0007).

## Decision

1. **Two uses, one per profile of ADR-0021.** The test for friends and family is the single-instance profile: one server running Docker
   Compose. The scaled Kubernetes profile stays the production-oriented one. No code differs between them.
2. **OVHcloud**, in an EU data centre: a VPS with 4 vCores and 8 GB for the server, its DNS, and its S3-compatible storage for backups.
3. **OpenTofu** describes the infrastructure, in `turnbase-platform/deploy/tofu/`. State and plan files are encrypted, and are never in git.
4. **The templates cannot delete data.** The server and the backup bucket refuse to be destroyed, and the server's own storage credential
   cannot delete backups.
5. **The pipeline checks the templates and never applies them.** It holds no OVHcloud credentials. An apply is a paid order, so a person does it.
6. **Everything specific to OVHcloud stays in that directory.** The application knows PostgreSQL, Redis, S3 and OIDC, not a provider.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Two servers with k3s | It exercises the Helm chart and separates the games from the database. It costs a second server and a cluster to maintain, for a handful of players |
| Managed Kubernetes | Right for the scaled profile. For this use the nodes, load balancer and storage cost several times the one server |
| Scale to zero | A stopped instance is still billed, and a shelved one must first be restored from an image. A VPS has a low fixed price, so there is nothing to save |
| AWS or another large provider | More services than this needs, at a higher and less predictable price. The Helm chart keeps the option open |
| Terraform | The same language and provider. Its licence is no longer open source, and OpenTofu encrypts the state file itself |

## Consequences

- **The games share a machine with the database.** An escape from the sandbox reaches everything. That is accepted for official games and
  invited people only; `IMP-M22-05` measures separate machines, and no public upload opens before `IMP-M22-08`.
- **One server is one point of failure.** A restart interrupts games, which resume by room recovery (ADR-0008). A lost server
  means restoring a backup, which loses about five minutes ([ADR-0025](0025-continuous-encrypted-backups.md)).
- **What the checks do not prove:** that OVHcloud accepts the order, the plan names and the permissions. A mock answers in the tests. The first
  apply is the first real evidence.
- **Still to build when the owner resumes the deployment:** the server's setup, a Compose file fit for the internet, and the deployment command.
  The backup job and a tested restore followed on 2026-12-25 (ADR-0025).
