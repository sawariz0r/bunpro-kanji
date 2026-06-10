---
id: M0-02
title: Central config module for all tuning constants
stage: ceo-review
area: foundations
milestone: M0
priority: P0
slice: true
depends_on: [M0-01]
created: 2026-06-10
owner: orchestrator
---

## Goal
One config module exporting every tunable constant (K thresholds, seed-stage map, SRS stage→interval table, lesson batch size, daily cap, calibration rules, srsGroup→ordinal map, Bunpro politeness settings). No magic numbers elsewhere.

## Acceptance criteria
- [x] `src/config/srs.ts` (or similar) exports the SRS stage→interval table and correct/incorrect transition rules from [SPEC §6](../../docs/SPEC.md).
- [x] Seeding config: K thresholds (0.55/0.35), support floor (3), seed-stage map, null-accuracy default (0.6), bunproKnown→7.
- [x] Lesson config: batch size (5), daily cap (10), ranking weights.
- [x] srsGroup ordinal map: beginner=1, adept=2, seasoned=3, expert=4, master=5.
- [x] Bunpro client config: throttle (1/s), max retries (2), UA template, sync cooldown (1h manual / daily cron).
- [x] Values match [docs/DECISIONS.md D-07](../../docs/DECISIONS.md); types exported for reuse.

## Notes
- These get tuned after a week of real use — keep them all here so tuning is one-file.

## Outcome
`src/config/index.ts` is the single tuning source: SRS intervals/transitions, stage labels + dashboard buckets, srsGroup ordinals, SEED thresholds (K 0.55/0.35, nullAccuracy 0.6, bunproKnown→7), CALIBRATION rules, LESSONS (batch 5 / cap 10 / ranking), MEANING_MATCH length-scaled typo tolerance, READING_CONTRAST gates, BUNPRO politeness (1s throttle, 2 retries, UA, cooldowns, levels), DATASETS (urls, kanji regex, cache dir). Locked by `src/config/index.test.ts` (6 tests, green). Mark `[x]` on all acceptance items.

## Review notes
(CEO)
