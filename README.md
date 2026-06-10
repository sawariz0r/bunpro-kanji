# Ashiba (足場)

A single-user, WaniKani-style **kanji SRS whose curriculum comes from your own [Bunpro](https://bunpro.jp) vocabulary**. Instead of abstract levels, every kanji card is anchored to real words you already study ("you know 食べる, 食堂, 定食 — this is 食"). Bunpro is **read-only**: Ashiba ingests your vocab SRS state to build and prioritize the kanji deck and to seed prior knowledge, but **all kanji progress lives in Ashiba's own database. Nothing is ever written to Bunpro.**

Built with Next.js (App Router) + Payload CMS 3 on MongoDB, Tailwind v4. Dark-first, keyboard-driven.

> **Project docs:** [AGENTS.md](AGENTS.md) (how to work in this repo) · [docs/SPEC.md](docs/SPEC.md) (product/tech spec) · [docs/DECISIONS.md](docs/DECISIONS.md) (decisions + learnings) · [docs/STUDY.md](docs/STUDY.md) (study-layer contract) · [bunpro-kanji-brief.md](bunpro-kanji-brief.md) (original brief + verified API contract).

## What it does

- **Ingests** your Bunpro vocab reviews (read-only) and derives a kanji graph: each kanji's meanings/readings (KANJIDIC2), the words that use it, the reading it takes in each, and how well you know those words.
- **Seeds** a provisional SRS stage per kanji from your vocab knowledge — then **calibrates** it with a real review before trusting the placement (knowing 食べる at Master doesn't prove you can read 食).
- **Studies** with a polished loop: lessons → typed reviews (meaning + reading-in-context, kana via `wanakana`) → classic WaniKani-style SRS stages → a reveal panel that connects each kanji back to the words you already own (the payoff).

## Requirements

- Node ≥ 24.9, pnpm ≥ 10
- MongoDB (local dev: a Docker container — see below)
- A Bunpro API token (Bunpro → Settings → API)

## Setup

```bash
cp .env.example .env          # then fill in the values (see below)
pnpm install

# Local MongoDB via Docker (host port 27018 to avoid clashing with other projects):
docker run -d --name ashiba-mongo -p 27018:27017 -v ashiba-mongo-data:/data/db mongo:7

pnpm seed:admin               # create the single admin user from ADMIN_EMAIL/ADMIN_PASSWORD
pnpm seed                     # seed the kanji deck from fixtures/ (offline, no API)  — OR:
pnpm sync                     # pull your live Bunpro data (hits the API; see politeness below)

pnpm dev                      # http://localhost:3000  — log in at /admin/login
```

### Environment (`.env` — never commit it)

| Var | What |
|---|---|
| `DATABASE_URI` | Mongo connection, e.g. `mongodb://127.0.0.1:27018/ashiba` |
| `PAYLOAD_SECRET` | Payload secret — `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `BUNPRO_API_TOKEN` | Your Bunpro API token. **Full-account credential** — see security note. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seeds the single admin login |

## Scripts

| Command | Does |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js dev / production build / serve |
| `pnpm typecheck` · `pnpm lint` · `pnpm test` | TS · ESLint · Vitest |
| `pnpm seed:admin` | Create the admin user (idempotent) |
| `pnpm seed` | Seed the deck from `fixtures/` (offline) |
| `pnpm sync` | Full live sync from Bunpro (rate-limited; ≈10 requests) |
| `pnpm sync:cron` | Same sync, recorded as `trigger: cron` (the production daily task); `--check` = offline DB smoke test |
| `pnpm generate:types` / `pnpm generate:importmap` | Regenerate Payload types / admin import map |

## ⚠️ Risks & security (read this)

- **Unofficial, experimental API.** Ashiba reads Bunpro via its frontend API, which is undocumented and **can change or break without notice**. The app is built to **fail soft**: study always continues from the local database, and the dashboard shows the last successful sync. Don't rely on sync always working.
- **Be kind to Bunpro.** A single shared HTTP client enforces the politeness rules: **read-only (zero write calls, ever)**, ≤ 1 request/second, retry-with-backoff on 5xx, a custom `User-Agent`, and aggressive caching. Full sync runs at most once/day (cron) plus a manual "Sync now" rate-limited to once/hour. Please keep it that way; don't post about the API on forums.
- **Your token is a full-account credential.** It is read from `BUNPRO_API_TOKEN` in the environment only — **never logged, never committed**. `.env` is gitignored. Treat it like a password.

## Attribution & licences (open data — no WaniKani content)

- **KANJIDIC2** — kanji meanings, readings, JLPT, frequency, stroke counts. © the [Electronic Dictionary Research and Development Group (EDRDG)](http://www.edrdg.org/), used under the EDRDG Licence. Source: <http://www.edrdg.org/wiki/index.php/KANJIDIC_Project>.
- **JmdictFurigana** — word→reading furigana mappings. From <https://github.com/Doublevil/JmdictFurigana> (derived from JMdict/EDICT, EDRDG Licence).
- Downloaded datasets are cached under `data/cache/` (gitignored) and fetched on first import.

## Deployment

Ships as a Docker container on [Coolify](https://coolify.io): multi-stage `Dockerfile` (non-root, `/healthz` health check, no secrets baked into the image), a persistent volume for `data/cache`, a daily `pnpm sync:cron` scheduled task, and a Mongo backup routine. Full runbook: **[docs/DEPLOY.md](docs/DEPLOY.md)**.

```bash
docker build -t ashiba .
docker run -p 3000:3000 -v ashiba-cache:/app/data/cache \
  -e DATABASE_URI=… -e PAYLOAD_SECRET=… -e BUNPRO_API_TOKEN=… ashiba
```
