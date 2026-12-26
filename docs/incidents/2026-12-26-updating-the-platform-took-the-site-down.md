# Updating the platform took the site down

**Found** 2026-12-26 by following our own README on a fresh copy. **Fixed** the same day.

## What happened

A running Compose installation got its monitoring added, one of the README's steps. That step changes the platform's settings, so Compose replaced the platform's
container with a new one. From then on every request, logins included, was answered with `502 Bad Gateway`. All containers were reported as healthy.

It would not have ended by itself, only by restarting the frontend. Any update of the platform on a small server could have caused it.

A second fault was hidden behind the first. Once requests reached the new container, it refused them all with `401`: everybody had been logged out.

## Why

- The frontend's proxy, nginx, looked up the platform's address once, when it started. The new container had another address, and nginx kept asking the old one.
- Kubernetes hides this, because the address of its Service does not change when the pods behind it do.
- The key that signs logins was a file inside the platform's container, so a new container made a new key. The specification promised that a restart logs nobody out,
  and a restart did not. A replacement did. In Kubernetes the key comes from a Secret.
- The nine failure drills could not show it. They stop, pause or crash a container, and it keeps its address or gets it back.

## What changed

- nginx looks the platform's address up again while it runs, and keeps an answer for 5 seconds at most.
- Compose keeps the key in a small volume of its own.
- In Kubernetes the chart gives nginx the platform's full service name, because nginx's own lookup does not know the short one.

Commits: [frontend `74eeb63`](https://github.com/turnbase-platform/turnbase-frontend/commit/74eeb63),
[platform `0ebd5a3`](https://github.com/turnbase-platform/turnbase-platform/commit/0ebd5a3).

## What guards it now

A tenth [drill](../specs/deployment/failure-drills.md), `platform-replace`, puts a new platform container at another address during a game. It failed before each of the two fixes, and players
are now back after 32 s. The frontend's `nginx.test.ts` fails when the proxy names the platform's address directly, and the chart's `render-test.sh` when the name is not the full one.

The change to the chart has been rendered and checked, but not run on a cluster.

## What we learned

- Restarting and replacing are different failures. We had only practised the first.
- "Healthy" was reported by each container about itself. Nothing asked whether the site worked through the front door.
