---
id: M0-01
title: Scaffold Next.js + Payload 3 app on Mongo (Docker), Tailwind, auth, health check
stage: implementing
area: foundations
milestone: M0
priority: P0
slice: true
depends_on: []
created: 2026-06-10
owner: scaffold-subagent
---

## Goal
A running Next.js (App Router) + Payload CMS 3 app backed by MongoDB (via Docker), with Tailwind, one admin auth user, and a health-check endpoint. `pnpm dev` boots; `/admin` loads; typecheck/lint/build green.

## Acceptance criteria
- [ ] App scaffolded (Payload 3 + Next.js App Router, Mongo adapter). `pnpm dev` serves the app and Payload `/admin`.
- [ ] `docker-compose.yml` provides a local MongoDB service; `DATABASE_URI` reads from env.
- [ ] Tailwind configured, dark-first base styles.
- [ ] Payload auth: a single admin (`Users` collection), seedable via env for first boot.
- [ ] Health-check route (`/api/health` or `/healthz`) returns 200 + `{status, lastSync?}` shape (lastSync can be null for now).
- [ ] `.env.example` documents all env vars (no secrets). `.gitignore` excludes `.env*`, `node_modules`, build output.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm build` all pass.

## Notes
- Stack + rationale: [docs/SPEC.md §6](../../docs/SPEC.md), [docs/DECISIONS.md D-03/D-04](../../docs/DECISIONS.md).
- `mongod` is NOT installed; Docker is. Use a Mongo container.
- Token handling per [AGENTS.md §2](../../AGENTS.md): `BUNPRO_API_TOKEN` env-only, never committed. `.env` is gitignored; `.env.example` has placeholder only.
- Keep it minimal — no app features yet, just a clean spine.

## Outcome
(filled when moving to ceo-review)

## Review notes
(CEO)
