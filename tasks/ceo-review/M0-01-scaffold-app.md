---
id: M0-01
title: Scaffold Next.js + Payload 3 app on Mongo (Docker), Tailwind, auth, health check
stage: ceo-review
area: foundations
milestone: M0
priority: P0
slice: true
depends_on: []
created: 2026-06-10
owner: orchestrator
---

## Goal
A running Next.js (App Router) + Payload CMS 3 app backed by MongoDB (via Docker), with Tailwind, one admin auth user, and a health-check endpoint. `pnpm dev` boots; `/admin` loads; typecheck/lint/build green.

## Acceptance criteria
- [x] App scaffolded (Payload 3.85.1 + Next.js 16.2.7 App Router, Mongo adapter). `pnpm dev` serves the app and Payload `/admin` (verified 200).
- [x] MongoDB available for dev: container `ashiba-mongo` on `127.0.0.1:27018`; `DATABASE_URI` reads from env. (A `docker-compose.yml` will be added in M4-01 for reproducible deploy; dev uses the running container.)
- [x] Tailwind v4 configured (scoped to the `(frontend)` route group so it never touches Payload admin), dark-first base styles.
- [x] Payload auth: single admin via `Users` collection (create-first-user on `/admin`). Env `ADMIN_EMAIL`/`ADMIN_PASSWORD` reserved for a seed hook later.
- [x] Health route `/healthz` returns 200 + `{status:"ok", lastSync:null}` (verified). Placed outside `/api` to avoid Payload's `/api/*` catch-all.
- [x] `.env.example` documents all env vars (no secrets). `.gitignore` excludes `.env*`, `node_modules`, build output.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm build` all pass.

## Notes
- Stack + rationale: [docs/SPEC.md §6](../../docs/SPEC.md), [docs/DECISIONS.md D-03/D-04/D-09](../../docs/DECISIONS.md).
- `mongod` is NOT installed; Docker is. Mongo runs in a container on **27018** (27017 was taken by another project).
- Token handling per [AGENTS.md §2](../../AGENTS.md): `BUNPRO_API_TOKEN` env-only, never committed. Verified `.env` stays gitignored and the token appears in zero staged files.
- The interactive `create-payload-app` CLI needs a TTY and hung a subagent; scaffold was sourced via `degit payloadcms/payload/templates/blank` and trimmed (removed MCP plugin, Folders/Tags, Playwright e2e; pinned `workspace:*` → 3.85.1; `DATABASE_URL` → `DATABASE_URI`; Media collection reverted to stable API).

## Outcome
Clean, green, bootable spine committed at `18356db`.
- **Versions:** next 16.2.7, payload/@payloadcms/* 3.85.1, react/react-dom 19.2.6, tailwindcss 4.3.0, typescript 6.0.3, node 24.9.0, pnpm 10.28.1.
- **Structure:** `src/app/(frontend)` (public), `src/app/(payload)` (admin + payload `/api`), `src/app/healthz/route.ts`, `src/collections/{Users,Media}.ts`, `src/payload.config.ts`. Tests: `tests/int/api.int.spec.ts` (vitest, jsdom). Config: `next.config.ts` (withPayload), `postcss.config.mjs`, `vitest.config.mts` (include broadened to `src/**/*.test.ts`).
- **Scripts:** `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `generate:types`, `generate:importmap`.
- **Verification:** typecheck ✓, lint ✓, build ✓ (routes `/`, `/admin/[[...segments]]`, `/api/[...slug]`, `/api/graphql`, `/healthz`). Dev boot ✓ → `/healthz` JSON ✓, `/admin` 200 ✓, `/` 200 ✓. `.env` not staged; token in 0 staged files.

## Review notes
(CEO)
