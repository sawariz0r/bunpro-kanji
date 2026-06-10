---
id: M2-03
title: Lessons (batch unlock + immediate quiz)
stage: implementing
area: frontend
milestone: M2
priority: P1
slice: false
depends_on: [M2-01]
created: 2026-06-10
owner: subagent-lessons
---

## Goal
Lesson flow that replaces "levels": rank unlearned kanji, unlock in batches, teach (kanji + meanings + readings + anchor words), then immediate quiz to enter SRS.

## Acceptance criteria
- [ ] Unlearned kanji ranked by `(support desc, avgWordSrs desc, freqRank asc)`.
- [ ] Unlock in batches of 5 (configurable); daily lesson cap (default 10).
- [ ] Lesson screen shows kanji, meanings, on/kun, anchor words with readings.
- [ ] Immediate quiz after the batch; passing enters the card into SRS at stage 1.
- [ ] 442 single-anchor kanji naturally sink to the bottom (correct).

## Notes
- [SPEC §6 seeding/ordering](../../docs/SPEC.md).

## Outcome
## Review notes
(CEO)
