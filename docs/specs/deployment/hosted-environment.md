# Hosted Environment

What the Helm chart needs when it runs somewhere other than a developer's machine: real host names, HTTPS,
optionally somebody else's PostgreSQL, Redis and object store, and secrets that no values file holds. It names no
provider. Which provider, and how a deployment is started, belong to the rest of M22
([ADR-0021](../../decisions/0021-deployment-profiles.md)).

Built by `IMP-M22-12`. The configuration keys themselves are in [`local-environment.md`](local-environment.md) §7.

---

## 1. Install

`turnbase-platform/deploy/helm/turnbase/values-hosted.example.yaml` is the starting point. Copy it, replace every
`example`, then:

```bash
helm upgrade --install turnbase deploy/helm/turnbase -f <your copy>
```

The cluster needs Kubernetes 1.33 or later, x86-64 nodes with cgroup v2, and AppArmor and seccomp for the game
sandbox ([`../game-host/game-sandbox.md`](../game-host/game-sandbox.md) §4), plus an ingress controller. The images must be
pullable: the chart has no `imagePullSecrets` value, so a private registry needs its credential on the namespace's
service account.

`deploy/helm/test/render-test.sh` renders the chart as a local and as a hosted installation and checks the result. It
runs in the platform repository's pipeline. It does not start anything.

## 2. The Spring profile

`springProfile` is `production` unless a values file says otherwise, and so is the profile baked into both images.
Only `values-local.yaml` and the compose file ask for `local`. The profile is not only a label: under `local` and `e2e`
the platform creates four users whose password is `password` ([`local-environment.md`](local-environment.md) §6).

Official games are deployed in every profile when `platform.seed.bundlesHostPath` names a directory with their bundles.
It is a path on the node, so the platform's node must have it.

## 3. Names and HTTPS

- `origins.platform` and `origins.gameFrontendTemplate` must be on two different registrable domains
  ([ADR-0007](../../decisions/0007-game-frontend-separate-domain.md)).
- Outside `springProfile: local`, and wherever `ingress.tls` is set, the chart refuses an origin that is not `https`: the
  session cookie is marked `Secure` from the origin's scheme.
- `ingress.tls` is the Ingress's own list. The games certificate is a wildcard, which Let's Encrypt issues only through a
  DNS challenge.
- `ingress.annotations` is added to the chart's annotation and wins over it. The chart's own one, the long read timeout that
  keeps an idle WebSocket open, is read by ingress-nginx only. Another controller needs its equivalent.
- `origins.platform` is compared exactly with the browser's `Origin`, port included, for every state-changing request and
  for the WebSocket handshake. A wrong value shows as `403`.

## 4. The client's address

The per-IP rate limits ([`../api-design/rate-limiting.md`](../api-design/rate-limiting.md) *Client identity*) need the address of
the person, and two hops can hide it:

1. **The ingress controller must see it.** A `LoadBalancer` or `NodePort` Service in front of it usually needs
   `externalTrafficPolicy: Local`, or every request comes from a node's address.
2. **The proxies behind it must believe the ingress.** `trustedProxies` lists the networks whose `X-Forwarded-For` counts. The
   frontend's proxy and the platform read the same value. It must cover the pod network and nothing that a client can
   connect from.

When either is wrong nothing fails: all users share one limit, and one person's failed logins lock everybody out.

## 5. Databases run by somebody else

Each of `postgres`, `redis` and `objectStore` has `enabled: true`, which runs it in the cluster. With `enabled: false` the chart creates nothing
for it and uses `external`. What must exist beforehand:

| Store | Requirement |
|---|---|
| PostgreSQL 16 | The database `postgres.database` and the role `postgres.appUser`, with the grants and the three extensions (`pgcrypto`, `pg_trgm`, `btree_gin`) of [`secrets-and-configuration.md`](secrets-and-configuration.md) §4. The application's role must not be a superuser. With `observability.postgresExporter.enabled` also `pg_stat_statements` in `shared_preload_libraries`, `pg_stat_statements.track_utility` off, and the role and extension of `files/monitor-role.sql` |
| Redis 7 | `maxmemory-policy noeviction`, which the platform asserts at startup, and no cluster mode |
| S3-compatible store | The private bucket `objectStore.bucket`, two keys with the rights in [`local-environment.md`](local-environment.md) §5, and a rule that lets a browser `PUT` from `origins.platform` only (`files/object-store/init.sh` has it) |

**PostgreSQL.** `external.parameters` is appended to the JDBC URL and defaults to `sslmode=require`, which encrypts the connection but
does not check who answers. Where the provider publishes its CA certificate, mount it with `platform.extraVolumes` and
`platform.extraVolumeMounts` and set `sslmode=verify-full&sslrootcert=<path>`.

**Redis.** `external.tls` is on by default and verifies the certificate against the JDK's trust store. A private CA goes in through a
Spring SSL bundle, set with `extraEnv` on the platform and the Game Host. The platform has two Redis clients, Spring's and the rate limiter's own; both
follow the same settings.

**S3.** `objectStore.publicEndpoint` is the store's address as a browser sees it, over HTTPS, and signed upload URLs carry it. The AWS SDK sends checksums that some S3-compatible stores refuse. `AWS_REQUEST_CHECKSUM_CALCULATION=when_required` in
`extraEnv` turns off the optional ones.

## 6. Secrets

Every component that needs a Secret accepts `existingSecret`, the name of one made beforehand, by hand or by an operator.
The chart then creates none and asks for no password. The keys are those of the matching template:

| Value | Keys |
|---|---|
| `platform.existingSecret` | `SPRING_DATASOURCE_PASSWORD`, `SPRING_DATA_REDIS_PASSWORD`, `TURNBASE_ARTIFACT_STORE_ACCESS_KEY`, `TURNBASE_ARTIFACT_STORE_SECRET_KEY`, `TURNBASE_JWT_KEY_SET`, `TURNBASE_ADMIN_USERNAME`, `TURNBASE_ADMIN_PASSWORD`; optional `TURNBASE_OAUTH_GOOGLE_CLIENT_ID`, `TURNBASE_OAUTH_GOOGLE_CLIENT_SECRET` |
| `gamehost.existingSecret` | `SPRING_DATA_REDIS_PASSWORD`, `TURNBASE_ARTIFACT_STORE_ACCESS_KEY`, `TURNBASE_ARTIFACT_STORE_SECRET_KEY` (the Game Host's own key, not the platform's) |
| `postgres.existingSecret` | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `TURNBASE_DB_APP_PASSWORD` |
| `redis.existingSecret` | `TURNBASE_REDIS_PASSWORD` |
| `objectStore.existingSecret` | `OBJECT_STORE_ADMIN_ACCESS_KEY`, `OBJECT_STORE_ADMIN_SECRET_KEY`, and both services' pairs as `TURNBASE_ARTIFACT_STORE_*` and `TURNBASE_GAMEHOST_ARTIFACT_STORE_*` |
| `observability.grafana.existingSecret` | `GF_SECURITY_ADMIN_PASSWORD` |
| `observability.postgresExporter.existingSecret` | `TURNBASE_DB_MONITOR_PASSWORD` |

Those of `postgres`, `redis`, `objectStore` and Grafana matter only for what the chart runs itself. Then the same password appears in two Secrets, and the two must agree: the
application's database password, the Redis password and the services' keys to the store. Pods read a Secret when they start, so a changed one needs a restart.

## 7. What is still missing

- Automated deployment. The infrastructure code for one provider exists as OpenTofu templates that have never been applied, for one server
  with Docker Compose and not for this chart ([ADR-0024](../../decisions/0024-single-server-on-ovhcloud.md), `turnbase-platform/deploy/tofu/`).
- Backups in this chart. With a managed PostgreSQL, switch on its recovery to a point in time, and versioning on the store of game files. The
  backup that TurnBase brings is for the single server ([`backup-and-restore.md`](backup-and-restore.md)).
- NetworkPolicies, and placing the Game Host on machines of its own (`IMP-M22-05`).
- TLS between the platform, the Game Host and the databases the chart runs itself.
