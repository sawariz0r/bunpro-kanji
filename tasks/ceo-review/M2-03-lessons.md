---
id: M2-03
title: Lessons (batch unlock + immediate quiz)
stage: ceo-review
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
- [x] Unlearned kanji ranked by `(support desc, avgWordSrs desc, freqRank asc)`.
- [x] Unlock in batches of 5 (configurable); daily lesson cap (default 10).
- [x] Lesson screen shows kanji, meanings, on/kun, anchor words with readings.
- [x] Immediate quiz after the batch; passing enters the card into SRS at stage 1.
- [x] 442 single-anchor kanji naturally sink to the bottom (correct).

## Notes
- [SPEC §6 seeding/ordering](../../docs/SPEC.md).

## Outcome
Lessons `/lessons`: `LessonSession` three-phase state machine (intro → teach → quiz). Intro frames 'N new kanji'. Teach pages through the batch (Enter/→ advance, ← back), each card reusing the reveal layout (glyph + meanings + on/kun + the words it appears in with SRS badges). Quiz reuses `<StudySession mode="lesson">` unchanged — no edit needed (mode was already plumbed to `submitSession`→`applySession`). Backend caps batch at `LESSONS.batchSize`=5, ranked support→srs→freq. Empty/cap state when no unlearned kanji. **Verified end-to-end in browser:** taught 内/交/関/付/数, completed the 10-task quiz 100%, summary 'Lesson complete', all 5 entered SRS stage 0→1 (calibrated, unlockedAt set, 10 reviewLogs written) — then reset to pristine. typecheck/lint/build green.## Review notes
(CEO)
