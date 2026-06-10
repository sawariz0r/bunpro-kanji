# Deploying Ashiba on Coolify

Production runbook: one Docker app (built from the repo `Dockerfile`) + one MongoDB resource, both on Coolify. Single user, fail-soft by design — if Bunpro's API breaks, study continues from the local DB.

## 1. MongoDB resource

1. Coolify → **+ New → Database → MongoDB** (Mongo 7.x to match dev).
2. Coolify provisions a persistent volume for `/data/db` automatically — verify it exists (Database → Persistent Storage). **Do not skip this**; all kanji progress lives here.
3. Note the internal connection string. With app and DB in the same Coolify project/network it looks like:
   `mongodb://<user>:<pass>@<mongo-resource-name>:27017/ashiba?authSource=admin`
4. Don't expose the Mongo port publicly; the app reaches it over Coolify's internal network.

## 2. App resource

1. Coolify → **+ New → Application → Private/Public repository**, pick this repo, **Build Pack: Dockerfile** (root `Dockerfile`).
2. **Port:** 3000 (the container `EXPOSE`s it; map your domain to it).
3. **Persistent volume:** add a Volume Mount → destination **`/app/data/cache`** (source: a named volume, e.g. `ashiba-cache`). This holds the downloaded open datasets (KANJIDIC2, JmdictFurigana, ~40 MB) and the Bunpro response cache, so syncs stay offline-capable and caches survive redeploys. The image creates the dir owned by the `node` user; an empty volume just means the first sync re-downloads the datasets.
4. **Health check:** the image ships a `HEALTHCHECK` against `GET /healthz` (port 3000). Coolify reads the container health state; if you configure Coolify's own health check instead, use path `/healthz`, port `3000`, expect 200.

### Environment variables

Set these under the app's **Environment Variables** (`.env.example` in the repo is the authoritative reference). All are **runtime** env — nothing is baked into the image at build time.

| Var | Value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | already set in the image; harmless to set again |
| `DATABASE_URI` | `mongodb://…/ashiba` from step 1 | internal Coolify hostname |
| `PAYLOAD_SECRET` | 64-hex random | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `BUNPRO_API_TOKEN` | your Bunpro token | **SECRET — full-account credential.** Mark it as a secret/locked var in Coolify ("Available at Buildtime" OFF). Never logged, never in the image, never in git. |
| `ADMIN_EMAIL` | your login email | used once by `pnpm seed:admin` |
| `ADMIN_PASSWORD` | your login password | same; mark as secret |

Deploy. First boot serves immediately — even with an unreachable Bunpro API or an empty DB (fail-soft), you just have nothing to study yet.

## 3. First boot — admin user + data

Open a terminal into the running app container (Coolify → app → Terminal) and run:

```bash
pnpm seed:admin   # creates the single admin user from ADMIN_EMAIL/ADMIN_PASSWORD (idempotent)
pnpm sync         # first full live sync from Bunpro (~10 polite requests; also downloads the datasets into /app/data/cache)
```

Log in at `https://your-domain/admin/login`. (Offline alternative: `pnpm seed` loads the fixture dataset instead of hitting Bunpro — the fixtures ship in the image.)

## 4. Daily sync — Coolify Scheduled Task

Coolify → app → **Scheduled Tasks → + Add**:

| Field | Value |
|---|---|
| Name | `daily-bunpro-sync` |
| Command | `pnpm sync:cron` |
| Frequency | `0 3 * * *` (03:00 UTC — adjust to a quiet hour) |
| Container | the app container (default) |

`pnpm sync:cron` is the same code path as the manual sync but records the SyncRun with `trigger: 'cron'`. It exits **non-zero on failure** (visible in the task's run history) while the app keeps serving — a broken Bunpro API never takes study down. Keep it at once per day; the manual "Sync now" in the app is additionally rate-limited to once per hour. Smoke test from the container terminal without touching the network: `pnpm sync:cron --check` (connects to the DB, prints the last SyncRun, exits 0).

## 5. Mongo backups

The DB is the only thing that matters (progress is ours; content re-derives from open datasets + Bunpro). Two options:

- **mongodump via a Scheduled Task** on the Mongo resource (or any container with `mongodump` and network access):

  ```bash
  mongodump --uri="mongodb://<user>:<pass>@<mongo-resource-name>:27017/ashiba?authSource=admin" \
    --gzip --archive=/data/db/backups/ashiba-$(date +%F).archive
  ```

  Run it daily (e.g. `30 3 * * *`, after the sync), and prune old archives occasionally. Restore with `mongorestore --gzip --archive=<file> --drop`.
- **Volume snapshot:** Coolify's backup feature on the database resource (S3-compatible target), or snapshot the `/data/db` volume at the host level.

## 6. When Bunpro breaks (and it will, eventually)

The Bunpro API is unofficial and may change without notice. Expected behavior:

- The app **keeps serving and study continues** entirely from the local DB — reviews, lessons, SRS all work offline from Bunpro.
- `pnpm sync:cron` fails fast, exits non-zero, and records a SyncRun with `status: 'error'` (visible in the Payload admin under SyncRuns and on the dashboard's last-sync indicator).
- No retry storms: the shared client does at most 2 backoff retries on 5xx, 1 req/s, then gives up until the next scheduled run.
- Fix = update the client in `src/lib/bunpro/` against the new contract (see `bunpro-kanji-brief.md`), or simply live off the local DB — nothing is lost.
