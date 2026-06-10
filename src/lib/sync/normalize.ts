/**
 * Normalize the two ingest sources (live joined rows + the offline fixture)
 * into one shared `NormalizedVocab` shape. The derive pipeline (derive.ts) only
 * ever sees this shape, so live sync and fixture seed share the exact same core.
 */

import type { SrsGroup } from '@/config'
import type { JoinedRow } from './join'

/** A single Bunpro vocab item, source-agnostic, ready for derive. */
export interface NormalizedVocab {
  bunproReviewableId: number
  word: string
  /** Filled later (live: lazy vocabDetail; fixture: absent). */
  kana?: string
  meaning: string
  /** Bunpro level string, e.g. "N5" / "A4". */
  jlpt: string
  srsGroup: SrsGroup
  streak: number
  accuracy: number | null
  timesStudied: number
  nextReview: string | null
  slug: string
}

/** The shape of one item in `fixtures/vocab_reviews.json`. */
export interface FixtureVocabReview {
  review_id: number
  word: string
  meaning: string
  jlpt: string
  srs_group: SrsGroup
  streak: number
  accuracy: number | null
  times_studied: number
  next_review: string | null
  reviewable_id: number
}

/** Map a live joined row → normalized vocab. `srsGroup` is the level being fetched. */
export function normalizeLiveRow(row: JoinedRow, srsGroup: SrsGroup): NormalizedVocab {
  return {
    bunproReviewableId: row.reviewableId,
    word: row.title,
    meaning: row.meaning,
    jlpt: row.level,
    srsGroup,
    streak: row.streak,
    accuracy: row.accuracy,
    timesStudied: row.timesStudied,
    nextReview: row.nextReview,
    slug: row.slug,
  }
}

/** Map a fixture review → normalized vocab (no kana, no slug). */
export function normalizeFixtureRow(item: FixtureVocabReview): NormalizedVocab {
  return {
    bunproReviewableId: item.reviewable_id,
    word: item.word,
    meaning: item.meaning,
    jlpt: item.jlpt,
    srsGroup: item.srs_group,
    streak: item.streak,
    accuracy: item.accuracy,
    timesStudied: item.times_studied,
    nextReview: item.next_review,
    slug: '',
  }
}
