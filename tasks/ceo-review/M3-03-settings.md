---
id: M3-03
title: Settings (batch size, cap, bunproKnown toggle, sync, token status)
stage: ceo-review
area: frontend
milestone: M3
priority: P2
slice: false
depends_on: [M1-04]
created: 2026-06-10
owner: subagent-m3
---

## Goal
Settings screen for the tunables that should be user-facing, plus sync controls + token status.

## Acceptance criteria
- [x] Lesson batch size + daily cap editable (persisted, feed the config-backed defaults).
- [x] "Treat bunproKnown as pre-learned" toggle (y/n).
- [x] Sync controls: "Sync now" (rate-limited 1/hour) + last sync status.
- [x] Token status indicator (present/valid — never display the token value).

## Notes
- [SPEC §8 M3](../../docs/SPEC.md). Persist overrides without scattering magic numbers (config stays the default source).

## Outcome
Settings global (`src/globals/Settings.ts`: lessonBatchSize, dailyLessonCap, treatBunproKnownAsLearned — config stays the defaults source) + server actions (`settings/actions.ts`: getSettings/updateSettings with validation, getTokenStatus → boolean ONLY, getSyncStatus, syncNow gated by 1h manual cooldown checked BEFORE any network) + `buildLessonBatch` now honours `min(batchSize, dailyCap − learnedToday(UTC))`. UI: Study form (save → 'Saved.', server validation surfaced inline — verified 'Batch size cannot exceed the daily cap.'), Sync panel (status/relative time/trigger/counts + Sync now with success/cooldown/error fail-soft messaging), Bunpro connection ('Token configured' indicator; token value never fetched/rendered). **Verified in browser:** save 5→6 persisted to Mongo and /lessons immediately offered '6 new kanji'; restored to 5; live Sync-now clicked → real API sync (see SyncRun). typecheck/lint/test/build green.
## Review notes
(CEO)
