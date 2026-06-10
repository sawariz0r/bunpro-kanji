/**
 * Ashiba tuning constants — the single source of truth for every number that
 * shapes scheduling, seeding, lessons, and Bunpro politeness. These get tuned
 * after a week of real use (DECISIONS D-07), so keep them here, not inline.
 */

export const VERSION = '0.1.0'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// ---------------------------------------------------------------------------
// SRS engine — classic WaniKani intervals (DECISIONS D-08, SPEC §6)
// ---------------------------------------------------------------------------

export const SRS = {
  minStage: 1,
  maxStage: 9,
  burnedStage: 9,
  /** Threshold at/above which an incorrect answer drops 2 stages instead of 1. */
  guruStage: 5,
  incorrectPenalty: { belowGuru: 1, guruAndAbove: 2 },
} as const

/** Interval until the next review for each stage. Stage 9 (Burned) has no next review. */
export const SRS_INTERVALS_MS: Record<number, number | null> = {
  1: 4 * HOUR,
  2: 8 * HOUR,
  3: 1 * DAY,
  4: 2 * DAY,
  5: 7 * DAY,
  6: 14 * DAY,
  7: 30 * DAY,
  8: 120 * DAY,
  9: null,
}

/** Human labels for stages, WaniKani-style, used in the UI / dashboard buckets. */
export const SRS_STAGE_LABELS: Record<number, string> = {
  0: 'Unlearned',
  1: 'Apprentice I',
  2: 'Apprentice II',
  3: 'Apprentice III',
  4: 'Apprentice IV',
  5: 'Guru I',
  6: 'Guru II',
  7: 'Master',
  8: 'Enlightened',
  9: 'Burned',
}

/** Coarse buckets for the dashboard stage-distribution chart. */
export const SRS_BUCKETS: { key: string; label: string; stages: number[] }[] = [
  { key: 'apprentice', label: 'Apprentice', stages: [1, 2, 3, 4] },
  { key: 'guru', label: 'Guru', stages: [5, 6] },
  { key: 'master', label: 'Master', stages: [7] },
  { key: 'enlightened', label: 'Enlightened', stages: [8] },
  { key: 'burned', label: 'Burned', stages: [9] },
]

// ---------------------------------------------------------------------------
// Seeding — Bunpro vocab knowledge → prior kanji stage (SPEC §6, DECISIONS D-06)
// ---------------------------------------------------------------------------

export type SrsGroup = 'beginner' | 'adept' | 'seasoned' | 'expert' | 'master'

/** avgWordSrs scale: beginner=1 … master=5. */
export const SRS_GROUP_ORDINAL: Record<SrsGroup, number> = {
  beginner: 1,
  adept: 2,
  seasoned: 3,
  expert: 4,
  master: 5,
}

export const SRS_GROUPS: SrsGroup[] = ['beginner', 'adept', 'seasoned', 'expert', 'master']

export const SEED = {
  /** K = (avgWordSrs/5) * (avgAccuracy/100) * min(support,5)/5 */
  supportCap: 5,
  /** accuracy is null for barely-studied items — treat as this fraction (0–1). */
  nullAccuracy: 0.6,
  thresholds: {
    high: { minK: 0.55, minSupport: 3, stage: 5 }, // Guru I
    mid: { minK: 0.35, stage: 3 }, // Apprentice III
  },
  defaultStage: 0, // unlearned — goes through a lesson first
  bunproKnownStage: 7, // Master, still calibration-checked
} as const

// ---------------------------------------------------------------------------
// Calibration — first review verifies seeded placement (SPEC §4 flow B)
// ---------------------------------------------------------------------------

export const CALIBRATION = {
  /** A card's first-ever review tests both of these; both must pass to confirm. */
  tasks: ['meaning', 'reading'] as const,
  /** Fail either calibration task → demote here and enqueue a lesson. */
  demoteStage: 1,
} as const

// ---------------------------------------------------------------------------
// Lessons / unlock ordering (SPEC §6)
// ---------------------------------------------------------------------------

export const LESSONS = {
  /** Defaults; user-overridable in Settings (M3-03). */
  batchSize: 5,
  dailyCap: 10,
  /** Rank unlearned kanji by: support desc, avgWordSrs desc, freqRank asc. */
  ranking: ['support:desc', 'avgWordSrs:desc', 'freqRank:asc'] as const,
} as const

// ---------------------------------------------------------------------------
// Answer matching (SPEC §6 card tasks)
// ---------------------------------------------------------------------------

export const MEANING_MATCH = {
  /** WK-style: allow a little typo slack that scales with answer length. */
  allowedDistance(answerLength: number): number {
    if (answerLength <= 3) return 0
    if (answerLength <= 5) return 1
    return 2
  },
} as const

/** Reading-contrast task only unlocks at/above this stage, and only when a kanji
 *  has at least this many distinct readings among its anchors. */
export const READING_CONTRAST = {
  minStage: 5,
  minDistinctReadings: 2,
} as const

// ---------------------------------------------------------------------------
// Bunpro client politeness (AGENTS §2, DECISIONS D-05, brief contract)
// ---------------------------------------------------------------------------

export const BUNPRO = {
  baseUrl: 'https://api.bunpro.jp/api/frontend',
  authParam: 'dangerously_authenticate_using_api_token',
  reviewableType: 'Vocab',
  /** Only these levels are valid for srs_level_details; anything else → 500. */
  levels: ['beginner', 'adept', 'seasoned', 'expert', 'master'] as const,
  pageSize: 200,
  /** Hard floor between any two requests across the whole process. */
  throttleMs: 1000,
  maxRetries: 2,
  backoffBaseMs: 1000,
  userAgent: `ashiba/${VERSION} (personal tool)`,
  /** Manual "Sync now" is rate-limited to once per this window. */
  manualSyncCooldownMs: 1 * HOUR,
  /** Daily cron sync. */
  cronSyncIntervalMs: 1 * DAY,
} as const

// ---------------------------------------------------------------------------
// Open datasets
// ---------------------------------------------------------------------------

export const DATASETS = {
  kanjidic2Url: 'http://www.edrdg.org/kanjidic/kanjidic2.xml.gz',
  jmdictFuriganaUrl:
    'https://github.com/Doublevil/JmdictFurigana/releases/latest/download/JmdictFurigana.json.zip',
  /** Matches CJK Unified Ideographs + Extension A. */
  kanjiRegex: /[一-鿿㐀-䶿]/u,
  cacheDir: 'data/cache',
} as const

export const TIME = { SECOND, MINUTE, HOUR, DAY } as const
