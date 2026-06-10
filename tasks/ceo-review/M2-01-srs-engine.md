---
id: M2-01
title: SRS engine (classic WaniKani intervals)
stage: ceo-review
area: foundations
milestone: M2
priority: P0
slice: false
depends_on: [M1-01, M0-02]
created: 2026-06-10
owner: subagent-srs
---

## Goal
Pure, well-tested SRS engine: given a card + per-task results, compute the new stage and `nextReviewAt`. Classic intervals; WaniKani "all tasks must pass" semantics.

## Acceptance criteria
- [x] Stage→interval table from config (1→4h … 8→4mo, 9→Burned).
- [x] Correct: +1 stage. Incorrect: `max(1, stage - (stage≥5 ? 2 : 1))`.
- [x] Card is correct only if ALL its tasks that session are correct.
- [x] `nextReviewAt` computed in UTC from stage interval; due = `nextReviewAt <= now`.
- [x] Stage 9 = Burned (retired, resurrectable).
- [x] Pure functions, exhaustively unit-tested (every transition, boundary at stage 5).

## Notes
- Spec: [SPEC §6 SRS engine](../../docs/SPEC.md), [DECISIONS D-08](../../docs/DECISIONS.md).

## Outcome
## Review notes
(CEO)
