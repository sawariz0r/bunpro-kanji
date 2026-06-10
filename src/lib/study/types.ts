/**
 * Study-layer shared shapes — the STUDY.md contract (M2).
 *
 * Pure type declarations only: importable by both the client (review/lesson UI)
 * and the server (queue/apply/reveal). Keep in sync with docs/STUDY.md.
 */

export type StudyMode = 'review' | 'calibration' | 'lesson'
export type TaskType = 'meaning' | 'reading' | 'contrast'

/** One renderable+checkable review/calibration item (server → client). */
export interface StudyItem {
  cardId: string
  /** The character. */
  kanji: string
  /** KANJIDIC2 meanings (acceptable answers). */
  meanings: string[]
  /** User synonyms (acceptable answers; empty for now). */
  synonyms: string[]
  onyomi: string[]
  kunyomi: string[]
  stage: number
  seedStage: number
  calibrated: boolean
  mode: 'review' | 'calibration'
  /** The tasks to run this session. Calibration always = [meaning, reading]. */
  tasks: StudyTask[]
  /** For the reveal panel + reading prompts. */
  anchors: AnchorView[]
}

export interface StudyTask {
  type: TaskType
  /** For reading/contrast: which anchor word to show (e.g. 食べる). */
  word?: string
  /** Kana the answer is checked against (e.g. ["たべる"]). */
  acceptableReadings?: string[]
  /** For contrast: a second word. */
  word2?: string
  acceptableReadings2?: string[]
}

export interface AnchorView {
  word: string
  /** Full word kana (JmdictFurigana / Vocab.kana). */
  wholeReading: string | null
  /** The reading this kanji takes here. */
  readingInWord: string | null
  meaning: string
  /** 'master' etc. */
  srsGroup: string
  /** "Master" etc. */
  srsLabel: string
  accuracy: number | null
}

/** Submitted back (client → server) after the session. */
export interface SessionResult {
  items: {
    cardId: string
    /** Per-task correctness as judged client-side; server re-applies SRS/calibration. */
    taskResults: { meaning?: boolean; reading?: boolean; contrast?: boolean }
    /** Raw answers for the ReviewLog. */
    answers: {
      task: 'meaning' | 'reading' | 'contrast'
      answer: string
      correct: boolean
      word?: string
    }[]
  }[]
}

export interface SessionSummary {
  total: number
  correct: number
  incorrect: number
  misses: { kanji: string; tasks: string[] }[]
  /** Stage changes for the summary screen. */
  changes: { kanji: string; stageBefore: number; stageAfter: number; label: string }[]
}

/** The reveal-panel payload (also embeddable directly from a StudyItem). */
export interface RevealPayload {
  kanji: string
  meanings: string[]
  onyomi: string[]
  kunyomi: string[]
  anchors: AnchorView[]
}
