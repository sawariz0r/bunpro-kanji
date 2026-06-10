---
id: M3-02
title: Kanji browser + detail pages
stage: ceo-review
area: frontend
milestone: M3
priority: P2
slice: false
depends_on: [M2-04]
created: 2026-06-10
owner: subagent-m3
---

## Goal
Browse/search the whole kanji deck; per-kanji detail page.

## Acceptance criteria
- [x] Browser: search + filter by stage, JLPT, support.
- [x] Detail page: the card + anchor words + review history.
- [x] Fast, keyboard-friendly, dark-first.

## Notes
- [SPEC §8 M3](../../docs/SPEC.md).

## Outcome
Browse `/browse`: server-rendered grid (60/page, prev/next preserving params) of glyph+meaning+stage badge+support tiles; URL-param filters `?q=` (kanji chars→`char in`, else meanings contains), `?stage=` (bucket), `?jlpt=`, `?sort=` (support|freq|stage); one debounced client component for the inputs. Detail `/kanji/[char]`: hero (glyph, meanings, on/kun, JLPT/freq/strokes/bunproKnown chips), card state (StageBadge n/9, seeded-at, calibrated, next review relative, accuracy + M/R split), anchor words via the same `buildReveal` data the study reveal uses (shared `AnchorList` extracted from RevealPanel — markup unchanged, 96 tests green), review history (last 20 logs: task chip, ✓/✕, answer, stage transition, relative time). `notFound()` for unknown chars. Verified in browser: grid, q=eat+stage=master filter, 食 detail (screenshots .previews/m3-browse.png, m3-kanji-detail.png). typecheck/lint/test/build green.
## Review notes
(CEO)
