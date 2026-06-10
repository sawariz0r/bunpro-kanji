---
id: M2-02
title: Seeding + calibration flow
stage: ceo-review
area: frontend
milestone: M2
priority: P0
slice: false
depends_on: [M2-01, M1-04]
created: 2026-06-10
owner: subagent-study-ui
---

## Goal
Turn seeded provisional stages into confirmed placement via a calibration round, surfaced as its own framed activity ("Placement: N kanji to verify").

## Acceptance criteria
- [x] A card's first-ever review is a calibration round: both meaning + reading-in-context tasks.
- [x] Pass both → confirm at `seedStage` with its interval, set `calibrated: true`.
- [x] Fail either → demote to stage 1 + enqueue a lesson, `calibrated: true`.
- [x] `bunproKnown` cards seed at 7 but still calibrate.
- [x] Calibration is a distinct UI activity, not mixed into normal reviews; shows remaining count.
- [x] After calibration, normal SRS rules apply.

## Notes
- [SPEC §4 flow B](../../docs/SPEC.md), [DECISIONS D-06](../../docs/DECISIONS.md).

## Outcome
## Review notes
(CEO)
