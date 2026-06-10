import { describe, it, expect } from 'vitest'

import type { ReviewableIncluded, SrsLevelDetails } from '@/lib/bunpro'
import { joinSrsPage } from './join'

type Data = SrsLevelDetails['reviews']['data']

/**
 * The headline Bunpro footgun (DECISIONS learning 2026-06-10): `included[].id`
 * is a STRING, `data[].attributes.reviewable_id` is an INT. The cast is
 * load-bearing — without it the join is silently empty. These tests prove both
 * directions.
 */
describe('joinSrsPage — string/int reviewable_id join', () => {
  // `reviewable_id` is an int; `included[].id` is the matching value as a string.
  const data: Data = [
    {
      id: '900001',
      type: 'review',
      attributes: {
        id: 900001,
        streak: 3,
        next_review: '2026-01-01T00:00:00.000Z',
        complete: false,
        is_fsrs: false,
        review_misses: 0,
        started_studying_at: null,
        reviewable_id: 368, // INT
        reviewable_type: 'Vocab',
        user_synonyms: [],
        created_at: '2025-01-01T00:00:00.000Z',
        updated_at: '2025-01-01T00:00:00.000Z',
        accuracy: 50,
        times_studied: 2,
        ghost_count: 0,
      },
    },
    {
      id: '900002',
      type: 'review',
      attributes: {
        id: 900002,
        streak: 0,
        next_review: null,
        complete: false,
        is_fsrs: false,
        review_misses: 0,
        started_studying_at: null,
        reviewable_id: 4060, // INT
        reviewable_type: 'Vocab',
        user_synonyms: [],
        created_at: '2025-01-01T00:00:00.000Z',
        updated_at: '2025-01-01T00:00:00.000Z',
        accuracy: null, // the null-accuracy footgun
        times_studied: 0,
        ghost_count: 0,
      },
    },
  ]

  const included: ReviewableIncluded[] = [
    {
      id: '368', // STRING
      type: 'Vocab',
      attributes: {
        id: '368',
        slug: 'koukai',
        title: '公開',
        meaning: 'opening to the public',
        level: 'N5',
        type_pascal: 'Vocab',
        type_snake: 'vocab',
      },
    },
    {
      id: '4060', // STRING
      type: 'Vocab',
      attributes: {
        id: '4060',
        slug: 'akiraka',
        title: '明らか',
        meaning: 'obvious',
        level: 'N3',
        type_pascal: 'Vocab',
        type_snake: 'vocab',
      },
    },
  ]

  it('produces a non-empty join across the string/int boundary', () => {
    const rows = joinSrsPage(data, included)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ reviewableId: 368, title: '公開', level: 'N5' })
    expect(rows[1]).toMatchObject({ reviewableId: 4060, title: '明らか', accuracy: null })
  })

  it('a naive `===` (no cast) would have matched NOTHING', () => {
    // This reproduces the bug the cast guards against: comparing an int datum id
    // to a string included id with strict equality yields zero matches.
    const naive = data.filter((d) =>
      included.some((inc) => (inc.id as unknown) === d.attributes.reviewable_id),
    )
    expect(naive).toHaveLength(0)

    // The real join, which casts, matches both.
    expect(joinSrsPage(data, included).length).toBeGreaterThan(0)
  })
})
