---
id: M1-03
title: KANJIDIC2 + JmdictFurigana importers
stage: implementing
area: api
milestone: M1
priority: P0
slice: true
depends_on: [M1-01]
created: 2026-06-10
owner: subagent-importers
---

## Goal
Importers that load KANJIDIC2 (per-kanji meanings, on/kun, jlpt, freq, grade, strokes) and JmdictFurigana (word+reading → per-character furigana). Downloaded, parsed, cached locally; queryable by the sync job.

## Acceptance criteria
- [ ] KANJIDIC2: download `kanjidic2.xml.gz`, parse, expose lookup by char → {meanings[], onyomi[], kunyomi[], jlpt?, freqRank?, strokeCount?, grade?}. EDRDG attribution recorded in README.
- [ ] JmdictFurigana: download release JSON zip, build index by `(text, reading)` with fallback by `text` alone; lookup returns per-character furigana segments.
- [ ] Furigana parser handles run-level annotations (multi-kanji words) — see open question in SPEC §9; prefer JmdictFurigana, degrade to `reading_here: null` on miss.
- [ ] Downloaded artifacts cached on disk (gitignored); importer is idempotent + offline after first fetch.
- [ ] Unit test: known lookups (e.g. 食 readings; 降りる → お/り segmentation) pass against a small committed sample.

## Notes
- Sources + licences: [SPEC §6 "Open datasets"](../../docs/SPEC.md), brief "Open datasets".
- Kanji extraction regex: `[一-鿿㐀-䶿]`.
- ~14/1,268 words won't map in current data — those get patched lazily via Bunpro vocab-detail in the sync job (M1-04).

## Outcome
(filled when moving to ceo-review)

## Review notes
(CEO)
