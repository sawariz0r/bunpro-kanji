---
id: M1-03
title: KANJIDIC2 + JmdictFurigana importers
stage: ceo-review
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
- [x] KANJIDIC2: download `kanjidic2.xml.gz`, parse, expose lookup by char → {meanings[], onyomi[], kunyomi[], jlpt?, freqRank?, strokeCount?, grade?}. EDRDG attribution recorded in README.
- [x] JmdictFurigana: download release JSON zip, build index by `(text, reading)` with fallback by `text` alone; lookup returns per-character furigana segments.
- [x] Furigana parser handles run-level annotations (multi-kanji words) — see open question in SPEC §9; prefer JmdictFurigana, degrade to `reading_here: null` on miss.
- [x] Downloaded artifacts cached on disk (gitignored); importer is idempotent + offline after first fetch.
- [x] Unit test: known lookups (e.g. 食 readings; 降りる → お/り segmentation) pass against a small committed sample.

## Notes
- Sources + licences: [SPEC §6 "Open datasets"](../../docs/SPEC.md), brief "Open datasets".
- Kanji extraction regex: `[一-鿿㐀-䶿]`.
- ~14/1,268 words won't map in current data — those get patched lazily via Bunpro vocab-detail in the sync job (M1-04).

## Outcome
Importers under `src/lib/datasets/` (`kanjidic.ts`, `furigana.ts`) + committed sample fixtures + tests. `getKanjidic()` downloads+gunzips+parses KANJIDIC2 (fast-xml-parser) → `Map<char, {meanings(en), onyomi, kunyomi, jlpt(old 1–4), freqRank, strokeCount, grade}>`; `getJmdictFurigana()` downloads+unzips (adm-zip)+parses → index with `lookup(text,reading?)` and `readingForKanjiInWord(text,kanji,reading?) → {reading, runLength}` (runLength>1 flags ambiguous multi-kanji runs, SPEC §9). Both cache parsed JSON to `data/cache/` (D-10), idempotent/offline after first fetch, urls/regex from `DATASETS`. **Live download verified end-to-end:** KANJIDIC2 13,108 kanji, JmdictFurigana 234,024 entries; 降りる→降→お (runLength 1). Caught + fixed a UTF-8 BOM in the released JSON. 17 offline tests green. typecheck/lint green.

## Review notes
(CEO)
