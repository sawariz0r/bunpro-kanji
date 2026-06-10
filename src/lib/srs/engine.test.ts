import { describe, it, expect } from 'vitest'

import { SRS, SRS_INTERVALS_MS, SRS_STAGE_LABELS } from '@/config'
import {
  nextStageOnCorrect,
  nextStageOnIncorrect,
  intervalMs,
  nextReviewAt,
  isDue,
  applyReview,
  resurrect,
  stageLabel,
  type ReviewStats,
} from './engine'

/** A fixed clock so interval offsets are exact and deterministic. */
const NOW = new Date('2026-06-10T00:00:00.000Z')

/** Fresh zeroed stats for an `applyReview` call. */
function emptyStats(): ReviewStats {
  return {
    correct: 0,
    incorrect: 0,
    streak: 0,
    perTask: {
      meaning: { correct: 0, incorrect: 0 },
      reading: { correct: 0, incorrect: 0 },
    },
  }
}

describe('nextStageOnCorrect', () => {
  it('advances every stage 1→2…8→9', () => {
    for (let stage = SRS.minStage; stage < SRS.maxStage; stage++) {
      expect(nextStageOnCorrect(stage)).toBe(stage + 1)
    }
  })

  it('caps at the Burned stage (9 stays 9)', () => {
    expect(nextStageOnCorrect(SRS.maxStage)).toBe(SRS.maxStage)
    expect(nextStageOnCorrect(8)).toBe(9)
  })
})

describe('nextStageOnIncorrect', () => {
  it('drops 1 below the Guru boundary', () => {
    expect(nextStageOnIncorrect(2)).toBe(1)
    expect(nextStageOnIncorrect(3)).toBe(2)
    expect(nextStageOnIncorrect(4)).toBe(3)
  })

  it('drops 2 at/above the Guru boundary', () => {
    expect(nextStageOnIncorrect(5)).toBe(3)
    expect(nextStageOnIncorrect(6)).toBe(4)
    expect(nextStageOnIncorrect(7)).toBe(5)
    expect(nextStageOnIncorrect(8)).toBe(6)
    expect(nextStageOnIncorrect(9)).toBe(7)
  })

  it('floors at the minimum stage', () => {
    expect(nextStageOnIncorrect(1)).toBe(1)
    expect(nextStageOnIncorrect(2)).toBe(1)
  })
})

describe('intervalMs', () => {
  it('matches the config table exactly', () => {
    for (const [stage, ms] of Object.entries(SRS_INTERVALS_MS)) {
      expect(intervalMs(Number(stage))).toBe(ms)
    }
  })

  it('returns null for Burned (9)', () => {
    expect(intervalMs(SRS.burnedStage)).toBeNull()
  })
})

describe('nextReviewAt', () => {
  it('adds the stage interval to now', () => {
    for (const [stageStr, ms] of Object.entries(SRS_INTERVALS_MS)) {
      const stage = Number(stageStr)
      const result = nextReviewAt(stage, NOW)
      if (ms == null) {
        expect(result).toBeNull()
      } else {
        expect(result).toEqual(new Date(NOW.getTime() + ms))
      }
    }
  })

  it('returns null for Burned', () => {
    expect(nextReviewAt(SRS.burnedStage, NOW)).toBeNull()
  })

  it('does not mutate the injected now', () => {
    const before = NOW.getTime()
    nextReviewAt(1, NOW)
    expect(NOW.getTime()).toBe(before)
  })
})

describe('isDue', () => {
  it('is due when nextReviewAt is exactly now', () => {
    expect(isDue({ nextReviewAt: NOW }, NOW)).toBe(true)
  })

  it('is due when nextReviewAt is in the past', () => {
    const past = new Date(NOW.getTime() - 1)
    expect(isDue({ nextReviewAt: past }, NOW)).toBe(true)
  })

  it('is not due when nextReviewAt is in the future', () => {
    const future = new Date(NOW.getTime() + 1)
    expect(isDue({ nextReviewAt: future }, NOW)).toBe(false)
  })

  it('is not due for burned/null cards', () => {
    expect(isDue({ nextReviewAt: null }, NOW)).toBe(false)
  })

  it('accepts an ISO string for nextReviewAt', () => {
    expect(isDue({ nextReviewAt: NOW.toISOString() }, NOW)).toBe(true)
    const future = new Date(NOW.getTime() + 1000).toISOString()
    expect(isDue({ nextReviewAt: future }, NOW)).toBe(false)
  })
})

describe('applyReview', () => {
  it('advances when all attempted tasks are correct', () => {
    const result = applyReview({
      stage: 3,
      stats: emptyStats(),
      taskResults: { meaning: true, reading: true },
      now: NOW,
    })
    expect(result.stageBefore).toBe(3)
    expect(result.stageAfter).toBe(4)
    expect(result.correct).toBe(true)
    expect(result.nextReviewAt).toEqual(new Date(NOW.getTime() + SRS_INTERVALS_MS[4]!))
  })

  it('demotes when any attempted task is incorrect (meaning ✓ + reading ✗)', () => {
    const result = applyReview({
      stage: 5,
      stats: emptyStats(),
      taskResults: { meaning: true, reading: false },
      now: NOW,
    })
    expect(result.correct).toBe(false)
    expect(result.stageBefore).toBe(5)
    // stage 5 incorrect → −2 → stage 3
    expect(result.stageAfter).toBe(3)
    expect(result.nextReviewAt).toEqual(new Date(NOW.getTime() + SRS_INTERVALS_MS[3]!))
  })

  it('handles single-task sessions (meaning only, correct)', () => {
    const result = applyReview({
      stage: 1,
      stats: emptyStats(),
      taskResults: { meaning: true },
      now: NOW,
    })
    expect(result.correct).toBe(true)
    expect(result.stageAfter).toBe(2)
  })

  it('handles single-task sessions (reading only, incorrect)', () => {
    const result = applyReview({
      stage: 4,
      stats: emptyStats(),
      taskResults: { reading: false },
      now: NOW,
    })
    expect(result.correct).toBe(false)
    expect(result.stageAfter).toBe(3)
  })

  it('throws when no task was attempted', () => {
    expect(() =>
      applyReview({ stage: 1, stats: emptyStats(), taskResults: {}, now: NOW }),
    ).toThrow()
  })

  it('updates card-level stats and streak on correct', () => {
    const stats: ReviewStats = {
      correct: 2,
      incorrect: 1,
      streak: 2,
      perTask: {
        meaning: { correct: 2, incorrect: 1 },
        reading: { correct: 1, incorrect: 0 },
      },
    }
    const result = applyReview({
      stage: 2,
      stats,
      taskResults: { meaning: true, reading: true },
      now: NOW,
    })
    expect(result.stats.correct).toBe(3)
    expect(result.stats.incorrect).toBe(1)
    expect(result.stats.streak).toBe(3)
    expect(result.stats.perTask.meaning).toEqual({ correct: 3, incorrect: 1 })
    expect(result.stats.perTask.reading).toEqual({ correct: 2, incorrect: 0 })
  })

  it('resets streak to 0 and bumps incorrect on a miss', () => {
    const stats: ReviewStats = {
      correct: 5,
      incorrect: 0,
      streak: 5,
      perTask: {
        meaning: { correct: 5, incorrect: 0 },
        reading: { correct: 5, incorrect: 0 },
      },
    }
    const result = applyReview({
      stage: 6,
      stats,
      taskResults: { meaning: false, reading: true },
      now: NOW,
    })
    expect(result.stats.streak).toBe(0)
    expect(result.stats.correct).toBe(5)
    expect(result.stats.incorrect).toBe(1)
    // per-task is graded individually regardless of overall result
    expect(result.stats.perTask.meaning).toEqual({ correct: 5, incorrect: 1 })
    expect(result.stats.perTask.reading).toEqual({ correct: 6, incorrect: 0 })
  })

  it('buckets contrast results into the reading per-task counters', () => {
    const result = applyReview({
      stage: 5,
      stats: emptyStats(),
      taskResults: { meaning: true, reading: true, contrast: false },
      now: NOW,
    })
    // overall incorrect because contrast failed
    expect(result.correct).toBe(false)
    expect(result.stageAfter).toBe(3)
    // reading bucket counts the passing reading (+1 correct) and the failing
    // contrast (+1 incorrect)
    expect(result.stats.perTask.reading).toEqual({ correct: 1, incorrect: 1 })
    expect(result.stats.perTask.meaning).toEqual({ correct: 1, incorrect: 0 })
  })

  it('caps stageAfter at Burned on correct from stage 8', () => {
    const result = applyReview({
      stage: 8,
      stats: emptyStats(),
      taskResults: { meaning: true, reading: true },
      now: NOW,
    })
    expect(result.stageAfter).toBe(9)
    expect(result.nextReviewAt).toBeNull()
  })

  it('does not mutate the input stats object', () => {
    const stats = emptyStats()
    const snapshot = JSON.parse(JSON.stringify(stats))
    applyReview({ stage: 1, stats, taskResults: { meaning: true }, now: NOW })
    expect(stats).toEqual(snapshot)
  })
})

describe('resurrect', () => {
  it('brings a Burned card back to Apprentice I by default', () => {
    expect(resurrect(SRS.burnedStage)).toBe(SRS.minStage)
  })

  it('respects an explicit target stage', () => {
    expect(resurrect(SRS.burnedStage, 4)).toBe(4)
  })

  it('leaves non-burned cards untouched', () => {
    expect(resurrect(5)).toBe(5)
    expect(resurrect(1)).toBe(1)
  })
})

describe('stageLabel', () => {
  it('returns the configured label for each stage', () => {
    for (const [stage, label] of Object.entries(SRS_STAGE_LABELS)) {
      expect(stageLabel(Number(stage))).toBe(label)
    }
  })

  it('falls back for unknown stages', () => {
    expect(stageLabel(99)).toBe('Stage 99')
  })
})
