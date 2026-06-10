---
id: M2-04
title: Reviews — keyboard-first loop with wanakana input
stage: implementing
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
- [ ] Builds a shuffled queue of due cards; meaning + reading tasks for a kanji interleaved but both required in-session.
- [ ] Meaning task: kanji alone → type English; accept any KANJIDIC2 meaning + user synonyms; fuzzy match (small Levenshtein).
- [ ] Reading-in-context: one anchor word, target kanji highlighted, NO furigana → type whole-word reading in kana via `wanakana` (romaji→kana IME-style).
- [ ] Reading-contrast (stage ≥5, only if ≥2 distinct readingInWord): two anchor words different readings → both answered.
- [ ] Card correct only if all its tasks correct (drives SRS via M2-01).
- [ ] Keyboard-first (Enter to submit/advance), instant feedback, session summary with misses.
- [ ] Anchor-word rotation across reviews (食 via 食べる one day, 定食 another).

## Notes
- [SPEC §6 Card tasks](../../docs/SPEC.md). Reveal panel is M2-05.

## Outcome
## Review notes
(CEO)
