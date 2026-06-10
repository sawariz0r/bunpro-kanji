import { describe, it, expect } from 'vitest'
import {
  SRS_INTERVALS_MS,
  SRS_GROUP_ORDINAL,
  SEED,
  BUNPRO,
  MEANING_MATCH,
  TIME,
  DATASETS,
} from './index'

describe('config constants', () => {
  it('has classic WaniKani intervals for stages 1..8 and burned=null', () => {
    expect(SRS_INTERVALS_MS[1]).toBe(4 * TIME.HOUR)
    expect(SRS_INTERVALS_MS[3]).toBe(1 * TIME.DAY)
    expect(SRS_INTERVALS_MS[5]).toBe(7 * TIME.DAY)
    expect(SRS_INTERVALS_MS[8]).toBe(120 * TIME.DAY)
    expect(SRS_INTERVALS_MS[9]).toBeNull()
  })

  it('maps srs groups to ordinals 1..5', () => {
    expect(SRS_GROUP_ORDINAL.beginner).toBe(1)
    expect(SRS_GROUP_ORDINAL.master).toBe(5)
  })

  it('keeps seeding thresholds per spec', () => {
    expect(SEED.thresholds.high).toMatchObject({ minK: 0.55, minSupport: 3, stage: 5 })
    expect(SEED.thresholds.mid).toMatchObject({ minK: 0.35, stage: 3 })
    expect(SEED.nullAccuracy).toBe(0.6)
    expect(SEED.bunproKnownStage).toBe(7)
  })

  it('throttles Bunpro to <=1 req/sec and uses the personal UA', () => {
    expect(BUNPRO.throttleMs).toBeGreaterThanOrEqual(1000)
    expect(BUNPRO.userAgent).toMatch(/^ashiba\/.+ \(personal tool\)$/)
    expect(BUNPRO.levels).toEqual(['beginner', 'adept', 'seasoned', 'expert', 'master'])
  })

  it('scales meaning typo tolerance with length', () => {
    expect(MEANING_MATCH.allowedDistance(2)).toBe(0)
    expect(MEANING_MATCH.allowedDistance(5)).toBe(1)
    expect(MEANING_MATCH.allowedDistance(9)).toBe(2)
  })

  it('extracts kanji with the CJK regex', () => {
    const chars = '食べる漢字abc'.match(new RegExp(DATASETS.kanjiRegex, 'gu')) ?? []
    expect(chars).toEqual(['食', '漢', '字'])
  })
})
