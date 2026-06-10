# Study-layer contract (M2)

> The shapes the review/calibration/lesson UI and the study backend share. Keep client + server in sync with this. Companion: [SPEC.md](./SPEC.md) §4/§6, [DECISIONS.md](./DECISIONS.md) D-06/D-08.

## Principles
- **Single-user, snappy, keyboard-first.** Answer-checking runs **client-side** with shared pure functions (`src/lib/study/check.ts`) for instant feedback (WaniKani feel). The server is authoritative for **applying** results (SRS transitions + logs). Leaking acceptable answers into the client payload is fine — single user.
- All tuning comes from `src/config` (`MEANING_MATCH`, `READING_CONTRAST`, `CALIBRATION`, `LESSONS`, `SRS*`). No magic numbers.
- The correct **whole-word reading** comes from JmdictFurigana (`getJmdictFurigana().lookup(word)?.reading`), falling back to `Vocab.kana` when patched. Per-kanji `readingInWord` comes from the `anchors` collection.

## Tasks (per SPEC §6)
- `meaning` — show the kanji alone → type English. Accept any KANJIDIC2 meaning + user synonyms; fuzzy via `MEANING_MATCH.allowedDistance(len)` (Levenshtein).
- `reading` — show ONE anchor word (target kanji highlighted, **no furigana**) → type the **whole-word** reading in kana (wanakana romaji→kana on the client). Check against the word's full reading.
- `contrast` — stage ≥ `READING_CONTRAST.minStage` (5) and only when the kanji has ≥ `READING_CONTRAST.minDistinctReadings` (2) distinct `readingInWord` among anchors: show two anchor words with different readings → answer both. (Generated as two `reading` sub-prompts.)

## Data shapes

```ts
// One renderable+checkable review/calibration item (server → client)
interface StudyItem {
  cardId: string
  kanji: string                 // the character
  meanings: string[]            // KANJIDIC2 meanings (acceptable answers)
  synonyms: string[]            // user synonyms (acceptable answers; empty for now)
  onyomi: string[]
  kunyomi: string[]
  stage: number
  seedStage: number
  calibrated: boolean
  mode: 'review' | 'calibration'
  // The tasks to run this session. Calibration always = [meaning, reading].
  tasks: StudyTask[]
  anchors: AnchorView[]         // for the reveal panel + reading prompts
}

interface StudyTask {
  type: 'meaning' | 'reading' | 'contrast'
  // for reading/contrast: which anchor word(s) to show
  word?: string                 // the anchor surface (e.g. 食べる)
  acceptableReadings?: string[] // kana the answer is checked against (e.g. ["たべる"])
  // for contrast: a second word
  word2?: string
  acceptableReadings2?: string[]
}

interface AnchorView {
  word: string
  wholeReading: string | null   // full word kana (JmdictFurigana / Vocab.kana)
  readingInWord: string | null  // the reading this kanji takes here
  meaning: string
  srsGroup: string              // 'master' etc.
  srsLabel: string              // "Master"
  accuracy: number | null
}

// Submitted back (client → server) after the session
interface SessionResult {
  items: {
    cardId: string
    // per-task correctness as judged client-side; server re-applies SRS/calibration
    taskResults: { meaning?: boolean; reading?: boolean; contrast?: boolean }
    // raw answers for the ReviewLog
    answers: { task: 'meaning'|'reading'|'contrast'; answer: string; correct: boolean; word?: string }[]
  }[]
}

interface SessionSummary {
  total: number
  correct: number
  incorrect: number
  misses: { kanji: string; tasks: string[] }[]
  // stage changes for the summary screen
  changes: { kanji: string; stageBefore: number; stageAfter: number; label: string }[]
}
```

## Server API (Next server actions in `src/app/(frontend)/study/actions.ts`, backed by `src/lib/study/*`)
- `getReviewQueue(limit?): Promise<StudyItem[]>` — cards where `calibrated=true && stage between 1..8 && isDue(now)`, shuffled, meaning+reading interleaved, contrast added when eligible. Rotates which anchor word is used for the reading task across reviews (vary by review count / pseudo-random by cardId+day).
- `getCalibrationQueue(limit?): Promise<StudyItem[]>` — cards where `calibrated=false && seedStage>0` (the 268 provisionally-seeded). `mode:'calibration'`, tasks always `[meaning, reading]`.
- `getLessonBatch(): Promise<StudyItem[]>` — unlearned cards (`seedStage===0 && !calibrated && unlockedAt==null`) ranked `(support desc, avgWordSrs desc, freqRank asc)`, sliced to the effective batch size (Settings `batchSize`, default `LESSONS.batchSize`), respecting the daily lesson cap. Lessons teach then quiz; on pass the card enters SRS at stage 1 (`unlockedAt=now`).
- `submitSession(result: SessionResult, mode): Promise<SessionSummary>` — for each item:
  - **calibration** (`!card.calibrated`): both `meaning`+`reading` must be correct → `calibrated=true`, `stage=seedStage`, `nextReviewAt=interval(seedStage)`. Fail either → `calibrated=true`, `stage=CALIBRATION.demoteStage` (1), `nextReviewAt=interval(1)` (enqueue as a normal apprentice card).
  - **review**: `applyReview` from `src/lib/srs` (all attempted tasks must pass). Update stage, nextReviewAt, stats.
  - **lesson**: on pass, `stage=1`, `calibrated=true`, `unlockedAt=now`, `nextReviewAt=interval(1)`.
  - Write a `reviewLogs` doc per task. Return the summary.
- `getReveal(cardId): Promise<{ kanji, meanings, onyomi, kunyomi, anchors: AnchorView[] }>` — the reveal panel payload (also embeddable directly from the StudyItem to avoid a round-trip).

## Counts the dashboard reads
- due reviews: `calibrated=true && stage 1..8 && isDue`
- calibration remaining: `calibrated=false && seedStage>0`
- lessons available: `seedStage===0 && unlockedAt==null` (capped per day)

## Notes
- `Vocab.kana` is mostly null today; resolve whole-word readings via JmdictFurigana at queue-build time. If a word is in neither JmdictFurigana nor `Vocab.kana`, skip its `reading` task (degrade — don't block the card; the meaning task still runs).
- Keep `check.ts` PURE and importable on the client (no `payload`, no `fs`). Levenshtein lives here.
- **Implemented (M2-06):** lib functions take `payload` as their first arg; the `actions.ts` server actions inject it and match the signatures above. `StudyItem.mode` is `'review'|'calibration'`; **lesson items reuse the shape and the UI knows it's a lesson from which queue it called** (`getLessonBatch`) — `submitSession(result, mode)` takes the authoritative `mode`. Client imports `./check`, `./types`, `./labels` directly (never the barrel) to avoid pulling `payload` into the bundle.
