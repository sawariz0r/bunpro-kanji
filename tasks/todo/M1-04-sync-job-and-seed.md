---
id: M1-04
title: Idempotent sync job + derived stats + seed-from-fixtures
stage: todo
area: api
milestone: M1
priority: P0
slice: true
depends_on: [M1-02, M1-03]
created: 2026-06-10
owner:
---

## Goal
The ingest workhorse: pull all 5 SRS levels × Vocab from Bunpro, upsert Vocab, extract kanji, rebuild Anchors via JmdictFurigana (lazy Bunpro-detail patch for misses), refresh `user_furigana` known signal, recompute derived stats, upsert Kanji + seed KanjiCards, log a SyncRun. Idempotent. Also a fixture-seed path that builds the same state from `fixtures/` without hitting the API.

## Acceptance criteria
- [ ] Sync pulls all 5 levels × Vocab, paginating via `pagy.next`; upserts Vocab by `bunproReviewableId`.
- [ ] **Join cast:** `included[].id` (string) ↔ `data[].attributes.reviewable_id` (int) cast before joining. **Dedicated unit test** proving the join is non-empty with mixed types (this is the headline acceptance gate).
- [ ] Null `accuracy` handled (treated as 0.6 in K, ignored in avg).
- [ ] Anchors rebuilt via JmdictFurigana; misses patched lazily via `vocabDetail` (cached permanently); unresolved → `readingInWord: null`, source `none`.
- [ ] Derived per kanji: `support`, `avgWordSrs` (srsGroup ordinals), `avgAccuracy` (ignoring nulls).
- [ ] `user_furigana` refreshed → `Kanji.bunproKnown`.
- [ ] KanjiCards seeded with `seedStage` per the K formula + bunproKnown rule (calibration handled in M2).
- [ ] Words leaving Bunpro: keep anchor, flag stale (don't delete).
- [ ] SyncRun logged (startedAt, finishedAt, counts, status, error?). Fails soft on API errors.
- [ ] Fixture-seed script reproduces a `kanji_cards.json`-equivalent from `fixtures/` (offline). **Acceptance:** derived kanji graph from DB matches the fixture's shape/counts (855 kanji, support counts, etc.).

## Notes
- Full contract + math: [SPEC §6](../../docs/SPEC.md). Gotchas logged in [DECISIONS Learnings](../../docs/DECISIONS.md).
- Politeness is enforced by the client (M1-02) — don't re-implement throttling here.
- This is the M1 acceptance centerpiece: "sync runs clean against live API; kanji_cards.json reproducible from DB; join gotcha tested."

## Outcome
(filled when moving to ceo-review)

## Review notes
(CEO)
