---
id: M4-01
title: Deploy — Dockerfile, Coolify, cron, docs, README risks
stage: implementing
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
- [ ] Multi-stage `Dockerfile` (Next.js + Payload standalone build); sensible health check wired to `/api/health`.
- [ ] Coolify config notes (env vars, ports, Mongo connection).
- [ ] Daily sync cron (server-side scheduler or Coolify scheduled task) + the manual button from M3-03.
- [ ] Env docs (`.env.example` complete) + Mongo backup note.
- [ ] README: what it is, setup, **risk disclosure** (unofficial experimental API may break; fail-soft; token is a full-account credential, env-only, never logged/committed). EDRDG/JmdictFurigana attribution.

## Notes
- [SPEC §8 M4](../../docs/SPEC.md), [DECISIONS D-05](../../docs/DECISIONS.md), brief "Risks to disclose in README".

## Outcome
## Review notes
(CEO)
