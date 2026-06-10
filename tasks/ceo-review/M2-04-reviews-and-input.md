---
id: M2-04
title: Reviews — keyboard-first loop with wanakana input
stage: ceo-review
area: frontend
milestone: M2
priority: P0
slice: false
depends_on: [M2-01]
created: 2026-06-10
owner: subagent-study-ui
---

## Goal
The core review session: due cards, interleaved meaning/reading tasks, keyboard-first, instant feedback, session summary. The product's daily driver.

## Acceptance criteria
- [x] Builds a shuffled queue of due cards; meaning + reading tasks for a kanji interleaved but both required in-session.
- [x] Meaning task: kanji alone → type English; accept any KANJIDIC2 meaning + user synonyms; fuzzy match (small Levenshtein).
- [x] Reading-in-context: one anchor word, target kanji highlighted, NO furigana → type whole-word reading in kana via `wanakana` (romaji→kana IME-style).
- [x] Reading-contrast (stage ≥5, only if ≥2 distinct readingInWord): two anchor words different readings → both answered.
- [x] Card correct only if all its tasks correct (drives SRS via M2-01).
- [x] Keyboard-first (Enter to submit/advance), instant feedback, session summary with misses.
- [x] Anchor-word rotation across reviews (食 via 食べる one day, 定食 another).

## Notes
- [SPEC §6 Card tasks](../../docs/SPEC.md). Reveal panel is M2-05.

## Outcome
## Review notes
(CEO)
