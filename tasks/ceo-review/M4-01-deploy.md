---
id: M4-01
title: Deploy — Dockerfile, Coolify, cron, docs, README risks
stage: ceo-review
area: infra
milestone: M4
priority: P2
slice: false
depends_on: [M1-04]
created: 2026-06-10
owner: deploy-subagent
---

## Goal
Production-deployable on Coolify via Docker, with a daily sync cron, env docs, Mongo backup note, and a README that discloses the unofficial-API risk.

## Acceptance criteria
- [x] Multi-stage `Dockerfile` (Next.js + Payload standalone build); sensible health check wired to `/api/health`.
- [x] Coolify config notes (env vars, ports, Mongo connection).
- [x] Daily sync cron (server-side scheduler or Coolify scheduled task) + the manual button from M3-03.
- [x] Env docs (`.env.example` complete) + Mongo backup note.
- [x] README: what it is, setup, **risk disclosure** (unofficial experimental API may break; fail-soft; token is a full-account credential, env-only, never logged/committed). EDRDG/JmdictFurigana attribution.

## Notes
- [SPEC §8 M4](../../docs/SPEC.md), [DECISIONS D-05](../../docs/DECISIONS.md), brief "Risks to disclose in README".

## Outcome
- **`Dockerfile`** — 4-stage (deps → build → prod-deps → runtime on `node:24-slim`), non-root `node` user, `EXPOSE 3000`, `HEALTHCHECK` against **`/healthz`** (the real route — the `/api/health` path in the criteria was stale; the M0 code ships `src/app/healthz/route.ts`). No secrets baked in: `PAYLOAD_SECRET`/`DATABASE_URI` in the build stage are inert placeholders; everything real is runtime env. Plus `.dockerignore` (excludes `.env*`, `data/`, docs/tasks/tests; **keeps `fixtures/`** so `pnpm seed` works offline in prod — documented in both files).
- **Standalone decision:** deliberately NOT `output: 'standalone'`. The daily cron runs `pnpm sync:cron` (tsx + `src/` + payload.config) inside the same container, which needs the real pruned prod `node_modules` anyway — standalone would ship a second traced tree for ~zero size win and breaks `next start`. Rationale in the Dockerfile header + DEPLOY.md. `tsx` moved devDeps → deps for this. Image: 1.95 GB (Next+Payload+sharp prod deps dominate).
- **Cron:** `pnpm sync:cron` (extends `scripts/sync-live.ts`, same code path, `trigger: 'cron'` — valid SyncRuns enum). Exits non-zero on failure while the app keeps serving (fail-soft). `--check` flag = offline smoke test (DB connect + last SyncRun, exit 0, zero network). Documented as Coolify Scheduled Task `0 3 * * *`.
- **`docs/DEPLOY.md`** — full Coolify runbook: Mongo resource + volume, app from Dockerfile, env table (BUNPRO_API_TOKEN marked secret, buildtime OFF), persistent volume at `/app/data/cache`, health check, scheduled task, first-boot (`pnpm seed:admin` + first sync), mongodump backup command + volume-snapshot alternative, "when Bunpro breaks" fail-soft section. README Deployment section now links to it; `sync:cron` added to scripts table. README risk disclosure + attribution were already in place (M1) — untouched.
- **Verified:** `docker build` clean; container run against dev Mongo (:27018, host.docker.internal) with a **throwaway** secret + `BUNPRO_API_TOKEN=dummy` → `/healthz` 200 `{"status":"ok"}`, `/admin/login` 200, Docker health `healthy` (proves fail-soft boot with a dead token); `pnpm sync:cron --check` exit 0 **both on host and inside the production container**. `typecheck` / `lint` / `test` (96) / `build` all green. No real sync run (live API cooldown respected).
- **Not in scope here:** the manual "Sync now" button is M3-03 (in flight separately); `/healthz` still reports `lastSync: null` — wiring it to the latest SyncRun is a small M3 dashboard follow-up.

## Review notes
(CEO)
