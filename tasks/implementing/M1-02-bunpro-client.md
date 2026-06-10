---
id: M1-02
title: Bunpro HTTP client (auth, throttle, backoff, cache) — read-only
stage: implementing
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
- [ ] Auth: appends `?dangerously_authenticate_using_api_token=true` AND sends `Authorization: Bearer ${BUNPRO_API_TOKEN}` (env-only).
- [ ] Throttle: serializes requests to ≤1/sec across the process (shared queue).
- [ ] Retry: exponential backoff on 5xx, max 2 retries, then fail soft (throw typed error caller can degrade on).
- [ ] UA header: `ashiba/{version} (personal tool)`.
- [ ] Response cache to DB (or a cache collection) keyed by URL; vocab-detail responses cached permanently.
- [ ] Typed methods ONLY for verified-working endpoints: `srsLevelDetails(level,page)`, `vocabDetail(slugOrId)`, `userFurigana()`, `user()`, `userDue()`, `userQueue()`. NO write methods.
- [ ] Levels restricted to `beginner|adept|seasoned|expert|master` (others 500).
- [ ] Unit tests with mocked fetch: throttle spacing, backoff, auth headers, cache hit. No live calls in unit tests.

## Notes
- Contract + gotchas: [SPEC §6](../../docs/SPEC.md), brief "Verified Bunpro API contract".
- Politeness rationale: [DECISIONS D-05](../../docs/DECISIONS.md). Token security: [AGENTS §2](../../AGENTS.md).
- Do NOT implement broken endpoints (`/reviews`, writes, bad levels).

## Outcome
(filled when moving to ceo-review)

## Review notes
(CEO)
