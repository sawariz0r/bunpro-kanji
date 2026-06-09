---
id: M0-02
title: Central config module for all tuning constants
stage: todo
area: foundations
milestone: M0
priority: P0
slice: true
depends_on: [M0-01]
created: 2026-06-10
owner:
---

## Goal
One config module exporting every tunable constant (K thresholds, seed-stage map, SRS stage→interval table, lesson batch size, daily cap, calibration rules, srsGroup→ordinal map, Bunpro politeness settings). No magic numbers elsewhere.

## Acceptance criteria
- [ ] `src/config/srs.ts` (or similar) exports the SRS stage→interval table and correct/incorrect transition rules from [SPEC §6](../../docs/SPEC.md).
- [ ] Seeding config: K thresholds (0.55/0.35), support floor (3), seed-stage map, null-accuracy default (0.6), bunproKnown→7.
- [ ] Lesson config: batch size (5), daily cap (10), ranking weights.
- [ ] srsGroup ordinal map: beginner=1, adept=2, seasoned=3, expert=4, master=5.
- [ ] Bunpro client config: throttle (1/s), max retries (2), UA template, sync cooldown (1h manual / daily cron).
- [ ] Values match [docs/DECISIONS.md D-07](../../docs/DECISIONS.md); types exported for reuse.

## Notes
- These get tuned after a week of real use — keep them all here so tuning is one-file.

## Outcome
(filled when moving to ceo-review)

## Review notes
(CEO)
