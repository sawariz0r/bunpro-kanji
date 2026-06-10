---
id: M1-04
title: Idempotent sync job + derived stats + seed-from-fixtures
stage: ceo-review
area: api
milestone: M1
priority: P0
slice: true
depends_on: [M1-02, M1-03]
created: 2026-06-10
owner: subagent-sync
---

## Goal
The ingest workhorse: pull all 5 SRS levels × Vocab from Bunpro, upsert Vocab, extract kanji, rebuild Anchors via JmdictFurigana (lazy Bunpro-detail patch for misses), refresh `user_furigana` known signal, recompute derived stats, upsert Kanji + seed KanjiCards, log a SyncRun. Idempotent. Also a fixture-seed path that builds the same state from `fixtures/` without hitting the API.

## Acceptance criteria
- [x] Sync pulls all 5 levels × Vocab, paginating via `pagy.next`; upserts Vocab by `bunproReviewableId`.
- [x] **Join cast:** `included[].id` (string) ↔ `data[].attributes.reviewable_id` (int) cast before joining. **Dedicated unit test** proving the join is non-empty with mixed types (this is the headline acceptance gate).
- [x] Null `accuracy` handled (treated as 0.6 in K, ignored in avg).
- [x] Anchors rebuilt via JmdictFurigana; misses patched lazily via `vocabDetail` (cached permanently); unresolved → `readingInWord: null`, source `none`.
- [x] Derived per kanji: `support`, `avgWordSrs` (srsGroup ordinals), `avgAccuracy` (ignoring nulls).
- [x] `user_furigana` refreshed → `Kanji.bunproKnown`.
- [x] KanjiCards seeded with `seedStage` per the K formula + bunproKnown rule (calibration handled in M2).
- [x] Words leaving Bunpro: keep anchor, flag stale (don't delete).
- [x] SyncRun logged (startedAt, finishedAt, counts, status, error?). Fails soft on API errors.
- [x] Fixture-seed script reproduces a `kanji_cards.json`-equivalent from `fixtures/` (offline). **Acceptance:** derived kanji graph from DB matches the fixture's shape/counts (855 kanji, support counts, etc.).

## Notes
- Full contract + math: [SPEC §6](../../docs/SPEC.md). Gotchas logged in [DECISIONS Learnings](../../docs/DECISIONS.md).
- Politeness is enforced by the client (M1-02) — don't re-implement throttling here.
- This is the M1 acceptance centerpiece: "sync runs clean against live API; kanji_cards.json reproducible from DB; join gotcha tested."

## Outcome
Pipeline under `src/lib/sync/` (`join → normalize → derive → persist`, entrypoints `sync.ts` live + `seed.ts` fixtures) + `scripts/seed-fixtures.ts` / `scripts/sync-live.ts` (+ `pnpm seed` / `pnpm sync`). `derive.ts` is the pure DB-free core (K formula, seedStage, support/avgWordSrs/avgAccuracy). `persist.ts` is idempotent and preserves live SRS progress on existing cards while refreshing derived stats; departed vocab flagged `stale`. Live `sync.ts` paginates 5 levels, joins (cast), pulls `userFurigana` for knownChars, lazily patches furigana misses via `vocabDetail`, fails soft with a SyncRun(error). **Reconciles EXACTLY against `kanji_cards.json`:** 855 kanji, 442 single-anchor, support/avg_srs/avg_acc all match, 日 spot-on; anchor readings 1969/1970 (one repeated-kanji 日曜日 delta, logged). **String/int join test** proves the cast is load-bearing (naive `===` → 0 rows). `pnpm seed` populated dev DB idempotently: vocabs 1530, kanjis 855, anchors 1970, kanjicards 855 (seedStage dist 0:587/3:108/5:73/7:87 — the 87 matches Bunpro's known-kanji count). Full suite 47 passing; typecheck/lint green.

## Review notes
(CEO)
