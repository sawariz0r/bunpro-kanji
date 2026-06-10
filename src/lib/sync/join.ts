/**
 * The headline Bunpro footgun (DECISIONS learning 2026-06-10, SPEC §6):
 * `data[].attributes.reviewable_id` is an **int**, `included[].id` is a
 * **string**. Joining without casting silently yields an empty result. This
 * module is the single place that performs the cast, and it has a dedicated
 * unit test proving the cast is load-bearing.
 */

import type { ReviewableIncluded, SrsLevelDetails } from '@/lib/bunpro'

/** A vocab datum joined to its reviewable's attributes. */
export interface JoinedRow {
  /** From `data[].attributes` — the live SRS state for the user. */
  reviewableId: number
  streak: number
  accuracy: number | null
  timesStudied: number
  nextReview: string | null
  /** From the matched `included[]` reviewable — the word itself. */
  title: string
  meaning: string
  /** Bunpro level string, e.g. "N5". */
  level: string
  slug: string
}

/**
 * Join a page's `data[]` to its `included[]` by casting `included[].id`
 * (string) to a number and comparing against `data[].attributes.reviewable_id`
 * (int). Pure. Data rows whose reviewable isn't present in `included` are
 * dropped (defensive — shouldn't happen for Vocab pages).
 */
export function joinSrsPage(
  data: SrsLevelDetails['reviews']['data'],
  included: ReviewableIncluded[],
): JoinedRow[] {
  // Index reviewables by their numeric id (cast once).
  const byId = new Map<number, ReviewableIncluded>()
  for (const inc of included) {
    byId.set(Number(inc.id), inc)
  }

  const rows: JoinedRow[] = []
  for (const datum of data) {
    const attrs = datum.attributes
    const inc = byId.get(attrs.reviewable_id)
    if (!inc) continue
    rows.push({
      reviewableId: attrs.reviewable_id,
      streak: attrs.streak,
      accuracy: attrs.accuracy,
      timesStudied: attrs.times_studied,
      nextReview: attrs.next_review,
      title: inc.attributes.title,
      meaning: inc.attributes.meaning,
      level: inc.attributes.level,
      slug: inc.attributes.slug,
    })
  }
  return rows
}
