---
id: M1-02
title: Bunpro HTTP client (auth, throttle, backoff, cache) — read-only
stage: ceo-review
area: api
milestone: M1
priority: P0
slice: true
depends_on: [M0-02]
created: 2026-06-10
owner: subagent-bunpro-client
---

## Goal
A single shared, polite, read-only Bunpro client. All Bunpro access goes through it. Enforces auth, 1 req/sec throttle, 5xx backoff (max 2), custom UA, and DB response caching. Zero write methods exist.

## Acceptance criteria
- [x] Auth: appends `?dangerously_authenticate_using_api_token=true` AND sends `Authorization: Bearer ${BUNPRO_API_TOKEN}` (env-only).
- [x] Throttle: serializes requests to ≤1/sec across the process (shared queue).
- [x] Retry: exponential backoff on 5xx, max 2 retries, then fail soft (throw typed error caller can degrade on).
- [x] UA header: `ashiba/{version} (personal tool)`.
- [x] Response cache to DB (or a cache collection) keyed by URL; vocab-detail responses cached permanently.
- [x] Typed methods ONLY for verified-working endpoints: `srsLevelDetails(level,page)`, `vocabDetail(slugOrId)`, `userFurigana()`, `user()`, `userDue()`, `userQueue()`. NO write methods.
- [x] Levels restricted to `beginner|adept|seasoned|expert|master` (others 500).
- [x] Unit tests with mocked fetch: throttle spacing, backoff, auth headers, cache hit. No live calls in unit tests.

## Notes
- Contract + gotchas: [SPEC §6](../../docs/SPEC.md), brief "Verified Bunpro API contract".
- Politeness rationale: [DECISIONS D-05](../../docs/DECISIONS.md). Token security: [AGENTS §2](../../AGENTS.md).
- Do NOT implement broken endpoints (`/reviews`, writes, bad levels).

## Outcome
Read-only client under `src/lib/bunpro/` (`client.ts`, `types.ts`, `errors.ts`, `index.ts`). Process-global throttle (≥1s between request starts via a shared promise-chain + nextStart stamp), exponential backoff (max 2) on 5xx → typed `BunproApiError`, 4xx no-retry, `BUNPRO.userAgent` header, auth via param + Bearer header (token header-only → cache keys are token-free by construction). Disk cache under `data/cache/bunpro/` (D-10) with `{fresh:true}` bypass and fail-soft stale serve on network failure. Verified-working endpoints only: `srsLevelDetails`, `iterateSrsLevel` (paginates pagy.next), `vocabDetail` (permanent cache), `userFurigana`, `user`, `userDue`, `userQueue`. **Zero write methods.** 14 mocked-fetch tests (auth/throttle/backoff/cache/fail-soft/token-redaction/pagination), no live calls. Cache root injectable via ctor/`BUNPRO_CACHE_DIR`. typecheck/lint/test green.

## Review notes
(CEO)
