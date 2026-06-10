/**
 * Pure SRS engine — classic WaniKani intervals (SPEC §6, DECISIONS D-08).
 *
 * Every function here is pure: it takes values in and returns values out, never
 * mutates its inputs, and never reads a clock — callers inject `now`. All the
 * tuning numbers (stage bounds, penalties, intervals, labels) come from
 * `@/config`; nothing is hardcoded here.
 */

import { SRS, SRS_INTERVALS_MS, SRS_STAGE_LABELS } from '@/config'

/** Per-task booleans for a single review session of one card. */
export interface TaskResults {
  meaning?: boolean
  reading?: boolean
  /**
   * Reading-contrast task (stage ≥5). Bucketed into the `reading` perTask
   * counters — see `applyReview` — since the persisted KanjiCard.stats schema
   * has no dedicated `contrast` bucket.
   */
  contrast?: boolean
}

/** Card-level + per-task accuracy counters, mirroring `KanjiCard.stats`. */
export interface ReviewStats {
  correct: number
  incorrect: number
  streak: number
  perTask: {
    meaning: { correct: number; incorrect: number }
    reading: { correct: number; incorrect: number }
  }
}

export interface ApplyReviewInput {
  stage: number
  stats: ReviewStats
  taskResults: TaskResults
  now: Date
}

export interface ApplyReviewResult {
  stageBefore: number
  stageAfter: number
  correct: boolean
  nextReviewAt: Date | null
  stats: ReviewStats
}

/** New stage after a correct answer: +1, capped at the Burned stage (9). */
export function nextStageOnCorrect(stage: number): number {
  return Math.min(SRS.maxStage, stage + 1)
}

/**
 * New stage after an incorrect answer: drop by the penalty (2 at/above the Guru
 * threshold, 1 below it), floored at the minimum stage.
 */
export function nextStageOnIncorrect(stage: number): number {
  const penalty =
    stage >= SRS.guruStage
      ? SRS.incorrectPenalty.guruAndAbove
      : SRS.incorrectPenalty.belowGuru
  return Math.max(SRS.minStage, stage - penalty)
}

/** Interval (ms) until the next review for a stage. Burned (9) → null. */
export function intervalMs(stage: number): number | null {
  return SRS_INTERVALS_MS[stage] ?? null
}

/** Absolute next-review time for a stage from `now`. Burned (9) → null. */
export function nextReviewAt(stage: number, now: Date): Date | null {
  const ms = intervalMs(stage)
  if (ms == null) return null
  return new Date(now.getTime() + ms)
}

/** A card is due when it has a next-review time that is at or before `now`. */
export function isDue(card: { nextReviewAt: string | Date | null }, now: Date): boolean {
  if (card.nextReviewAt == null) return false
  const at = card.nextReviewAt instanceof Date ? card.nextReviewAt : new Date(card.nextReviewAt)
  return at.getTime() <= now.getTime()
}

/**
 * Apply a graded review session to a card.
 *
 * WaniKani semantics: the card counts as correct only if every *attempted* task
 * is correct (at least one task must be attempted). On correct the stage
 * advances by one; on incorrect it drops by the penalty for its stage.
 *
 * Stats are updated immutably:
 *  - card-level `correct`/`incorrect` is bumped once by the overall result,
 *  - `streak` resets to 0 on incorrect, otherwise +1,
 *  - per-task `meaning`/`reading` counters are bumped by their own booleans, and
 *    `contrast` (if attempted) folds into the `reading` bucket.
 */
export function applyReview(input: ApplyReviewInput): ApplyReviewResult {
  const { stage, stats, taskResults, now } = input

  const attempted = (
    ['meaning', 'reading', 'contrast'] as const
  ).filter((task) => taskResults[task] !== undefined)

  if (attempted.length === 0) {
    throw new Error('applyReview: at least one task must be attempted')
  }

  const correct = attempted.every((task) => taskResults[task] === true)

  const stageBefore = stage
  const stageAfter = correct ? nextStageOnCorrect(stage) : nextStageOnIncorrect(stage)

  // Build per-task counters immutably; contrast folds into reading.
  const perTask = {
    meaning: { ...stats.perTask.meaning },
    reading: { ...stats.perTask.reading },
  }
  const bump = (bucket: { correct: number; incorrect: number }, ok: boolean | undefined) => {
    if (ok === undefined) return
    if (ok) bucket.correct += 1
    else bucket.incorrect += 1
  }
  bump(perTask.meaning, taskResults.meaning)
  bump(perTask.reading, taskResults.reading)
  bump(perTask.reading, taskResults.contrast)

  const nextStats: ReviewStats = {
    correct: stats.correct + (correct ? 1 : 0),
    incorrect: stats.incorrect + (correct ? 0 : 1),
    streak: correct ? stats.streak + 1 : 0,
    perTask,
  }

  return {
    stageBefore,
    stageAfter,
    correct,
    nextReviewAt: nextReviewAt(stageAfter, now),
    stats: nextStats,
  }
}

/** Bring a Burned card back into rotation. Default lands at Apprentice I. */
export function resurrect(stage: number, toStage: number = SRS.minStage): number {
  if (stage !== SRS.burnedStage) return stage
  return toStage
}

/** Human-readable label for a stage (WaniKani-style). */
export function stageLabel(stage: number): string {
  return SRS_STAGE_LABELS[stage] ?? `Stage ${stage}`
}
