---
id: M1-01
title: Payload collections for the domain model
stage: implementing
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
- [ ] Collections: `vocab`, `kanji`, `anchors`, `kanjiCards`, `reviewLogs`, `syncRuns`.
- [ ] Fields match SPEC §5 exactly (incl. `Vocab.bunproReviewableId` unique, `Kanji.char` unique, derived `support`/`avgWordSrs`/`avgAccuracy` on Kanji).
- [ ] Relationships: Anchor links kanji↔vocab; KanjiCard→kanji; ReviewLog→card.
- [ ] Indexes on the hot paths: `kanjiCards.nextReviewAt`, `kanjiCards.stage`, `vocab.bunproReviewableId`, `kanji.char`.
- [ ] Enums where SPEC implies them (srsGroup, anchor source, review task).
- [ ] Generated Payload types compile; `/admin` shows all collections.

## Notes
- Payload skill available — consult it for field/hook/access patterns.
- Derived stats are written by the sync job (M1-04), but the fields live here.
- Keep access control single-user (admin only).

## Outcome
(filled when moving to ceo-review)

## Review notes
(CEO)
