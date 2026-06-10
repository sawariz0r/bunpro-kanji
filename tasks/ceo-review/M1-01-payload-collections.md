---
id: M1-01
title: Payload collections for the domain model
stage: ceo-review
area: foundations
milestone: M1
priority: P0
slice: true
depends_on: [M0-01]
created: 2026-06-10
owner: subagent-collections
---

## Goal
Payload collections backing the domain model from [SPEC §5](../../docs/SPEC.md): Vocab, Kanji, Anchor (join), KanjiCard, ReviewLog, SyncRun (+ existing Users). Typed, indexed on the fields we query, admin-browsable.

## Acceptance criteria
- [x] Collections: `vocab`, `kanji`, `anchors`, `kanjiCards`, `reviewLogs`, `syncRuns`.
- [x] Fields match SPEC §5 exactly (incl. `Vocab.bunproReviewableId` unique, `Kanji.char` unique, derived `support`/`avgWordSrs`/`avgAccuracy` on Kanji).
- [x] Relationships: Anchor links kanji↔vocab; KanjiCard→kanji; ReviewLog→card.
- [x] Indexes on the hot paths: `kanjiCards.nextReviewAt`, `kanjiCards.stage`, `vocab.bunproReviewableId`, `kanji.char`.
- [x] Enums where SPEC implies them (srsGroup, anchor source, review task).
- [x] Generated Payload types compile; `/admin` shows all collections.

## Notes
- Payload skill available — consult it for field/hook/access patterns.
- Derived stats are written by the sync job (M1-04), but the fields live here.
- Keep access control single-user (admin only).

## Outcome
Six collections under `src/collections/` (+ shared `access.ts` with an `authenticated` helper): `vocab`, `kanji`, `anchors`, `kanjiCards`, `reviewLogs`, `syncRuns`. Registered in `payload.config.ts`. Schema matches SPEC §5; uniques on `vocab.bunproReviewableId` + `kanji.char` + `kanjiCards.kanji`; indexes on the hot paths (`kanjiCards.nextReviewAt`/`stage`, `kanji.support`, denormalized `kanjiChar` on cards/logs/anchors). Admin grouped Content/Study. `srsGroup` options reuse `SRS_GROUPS` from config. Verified: generate:types ✓ (interfaces Vocab/Kanji/Anchor/KanjiCard/ReviewLog/SyncRun), typecheck ✓, lint ✓, `tests/int/collections.int.spec.ts` boots Payload + queries each collection → full suite 13 passed.

## Review notes
(CEO)
