---
id: M3-01
title: Dashboard (due, lessons, calibration, forecast, distribution)
stage: ceo-review
area: frontend
milestone: M3
priority: P1
slice: false
depends_on: [M2-04]
created: 2026-06-10
owner: subagent-m3
---

## Goal
The home screen: at-a-glance status + a reason to start studying.

## Acceptance criteria
- [x] Due count, lessons available, calibration remaining.
- [x] Review forecast bar chart (upcoming reviews over time).
- [x] Stage distribution (apprentice/guru/master/burned style buckets).
- [x] Recently burned list.
- [x] Last successful sync timestamp + sync status (fail-soft visibility).

## Notes
- [SPEC §8 M3](../../docs/SPEC.md).

## Outcome
Dashboard home extended below the CTAs: **Review forecast** (pure-CSS 7-day bar chart, UTC-bucketed from `kanjiCards.nextReviewAt`, due cards excluded, aria-labelled, empty state), **Stage distribution** (segmented bar + legend via 6 parallel counts: Unlearned 587 / Apprentice 108 / Guru 73 / Master 87 / Enlightened 0 / Burned 0 = 855 ✓), **Recently burned** (last 8 by reviewLogs stageAfter=9, deduped; empty state 'Nothing burned yet — they're coming.'), **fail-soft sync line** (falls back to last successful run when latest failed). Queries in new `src/lib/dashboard.ts` (+ shared `timeAgo`); components `_ui/DashboardForecast|StageChart|RecentBurns.tsx`. Verified in browser logged-in (screenshot .previews/m3-dashboard.png) + lib functions run directly against seeded DB. typecheck/lint/test(96)/build green.
## Review notes
(CEO)
