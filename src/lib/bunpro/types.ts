/**
 * Typed shapes for the verified Bunpro frontend API (brief "Verified Bunpro API
 * contract", SPEC §6). These mirror the *real* response types — including the
 * id-type footgun below — so callers are forced to cast deliberately.
 */

import type { BUNPRO } from '@/config'

/** The only `level` values `srs_level_details` accepts; anything else → 500. */
export type BunproLevel = (typeof BUNPRO.levels)[number]

/**
 * `reviews.data[].attributes`. Note `reviewable_id` is an **int** here.
 *
 * FOOTGUN (DECISIONS learning 2026-06-10): to join a datum to its `included[]`
 * entry you must compare this `number` against `included[].id`, which is a
 * **string**. Cast before joining — that join is M1-04's job, but the types
 * here keep the mismatch visible so the cast can't be forgotten.
 */
export interface ReviewDatumAttributes {
  id: number
  streak: number
  next_review: string | null
  complete: boolean
  is_fsrs: boolean
  review_misses: number
  started_studying_at: string | null
  /** int — joins to `included[].id` (a string). Cast before joining. */
  reviewable_id: number
  reviewable_type: string
  user_synonyms: string[]
  created_at: string
  updated_at: string
  /** null for barely-studied items — handle it (brief gotcha). */
  accuracy: number | null
  times_studied: number
  ghost_count: number
}

export interface ReviewDatum {
  id: string
  type: string
  attributes: ReviewDatumAttributes
}

/** `reviews.included[].attributes`. Note `id` is a **string** (see footgun above). */
export interface ReviewableIncludedAttributes {
  /** STRING — joins to `data[].attributes.reviewable_id` (an int). Cast before joining. */
  id: string
  slug: string
  title: string
  meaning: string
  /** e.g. "N5". */
  level: string
  type_pascal: string
  type_snake: string
}

export interface ReviewableIncluded {
  id: string
  type: string
  attributes: ReviewableIncludedAttributes
}

export interface Pagy {
  next: number | null
  page?: number
  prev?: number | null
  last?: number | null
  count?: number
  pages?: number
  [key: string]: unknown
}

export interface SrsLevelDetails {
  type?: string
  reviews: {
    data: ReviewDatum[]
    included: ReviewableIncluded[]
  }
  pagy: Pagy
}

/** `GET /reviewables/vocab/{slug-or-id}` — has `kana` + `furigana`. Loose by design. */
export interface VocabDetail {
  /** e.g. "おりる". */
  kana?: string
  /** e.g. "降（お）りる" — fullwidth parens after a kanji run. */
  furigana?: string
  [key: string]: unknown
}

/** `GET /user/user_furigana` — flat map of kanji the user marked known. */
export type UserFurigana = Record<string, 'known'>

/** `GET /user` — profile + settings. Loose passthrough. */
export type BunproUser = Record<string, unknown>

/** `GET /user/due`. */
export interface BunproUserDue {
  total_due_grammar?: number
  total_due_vocab?: number
  [key: string]: unknown
}

/** `GET /user/queue` — deck settings. Loose passthrough. */
export type BunproUserQueue = Record<string, unknown>
