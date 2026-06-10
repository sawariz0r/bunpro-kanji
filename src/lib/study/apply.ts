/**
 * Apply a finished study session to the DB (server-only; STUDY.md contract).
 *
 * For each answered item we:
 *  - compute the new card state per mode (calibration / review / lesson),
 *  - persist `stage`/`nextReviewAt`/`stats`/`calibrated`/`unlockedAt` on the card,
 *  - write one `reviewLogs` doc per answered task,
 * and finally return a `SessionSummary` (totals + misses + stage changes).
 *
 * Calibration/lesson transitions are spelled out in SPEC §4 (flow B) and the
 * config (`CALIBRATION`); review transitions delegate to the SRS engine
 * (`applyReview`) — we never reimplement the schedule here.
 */

import type { Payload } from 'payload'

import { CALIBRATION } from '@/config'
import type { KanjiCard, Kanji } from '@/payload-types'
import { applyReview, intervalMs, nextReviewAt, stageLabel, type ReviewStats } from '@/lib/srs'

import type { SessionResult, SessionSummary, StudyMode } from './types'

/** Default stats group for cards that haven't accumulated any yet. */
function statsOf(card: KanjiCard): ReviewStats {
  const s = card.stats ?? {}
  const pt = s.perTask ?? {}
  return {
    correct: s.correct ?? 0,
    incorrect: s.incorrect ?? 0,
    streak: s.streak ?? 0,
    perTask: {
      meaning: {
        correct: pt.meaning?.correct ?? 0,
        incorrect: pt.meaning?.incorrect ?? 0,
      },
      reading: {
        correct: pt.reading?.correct ?? 0,
        incorrect: pt.reading?.incorrect ?? 0,
      },
    },
  }
}

function kanjiCharOf(card: KanjiCard): string {
  if (card.kanjiChar) return card.kanjiChar
  if (typeof card.kanji === 'object') return (card.kanji as Kanji).char
  return ''
}

interface CardTransition {
  stageBefore: number
  stageAfter: number
  patch: Partial<KanjiCard>
}

/**
 * Calibration: both meaning AND reading must pass to confirm the seeded
 * placement. Pass → `calibrated=true, stage=seedStage`. Fail either →
 * `calibrated=true, stage=CALIBRATION.demoteStage` (apprentice).
 */
function calibrationTransition(
  card: KanjiCard,
  taskResults: { meaning?: boolean; reading?: boolean },
  now: Date,
): CardTransition {
  const stageBefore = card.stage ?? 0
  const seedStage = card.seedStage ?? 0

  const attempted = (['meaning', 'reading'] as const).filter(
    (t) => taskResults[t] !== undefined,
  )
  const passed = attempted.length > 0 && attempted.every((t) => taskResults[t] === true)

  const stageAfter = passed ? seedStage : CALIBRATION.demoteStage
  const ms = intervalMs(stageAfter)
  return {
    stageBefore,
    stageAfter,
    patch: {
      calibrated: true,
      stage: stageAfter,
      nextReviewAt: ms == null ? null : new Date(now.getTime() + ms).toISOString(),
    },
  }
}

/** Lesson: on pass the card enters SRS at stage 1, unlocked now. */
function lessonTransition(card: KanjiCard, now: Date): CardTransition {
  const stageBefore = card.stage ?? 0
  const stageAfter = 1
  const ms = intervalMs(stageAfter)
  return {
    stageBefore,
    stageAfter,
    patch: {
      calibrated: true,
      stage: stageAfter,
      unlockedAt: now.toISOString(),
      nextReviewAt: ms == null ? null : new Date(now.getTime() + ms).toISOString(),
    },
  }
}

/** Review: delegate the schedule + stats to the SRS engine. */
function reviewTransition(
  card: KanjiCard,
  taskResults: { meaning?: boolean; reading?: boolean; contrast?: boolean },
  now: Date,
): CardTransition {
  const result = applyReview({
    stage: card.stage ?? 0,
    stats: statsOf(card),
    taskResults,
    now,
  })
  return {
    stageBefore: result.stageBefore,
    stageAfter: result.stageAfter,
    patch: {
      stage: result.stageAfter,
      nextReviewAt: result.nextReviewAt ? result.nextReviewAt.toISOString() : null,
      stats: result.stats,
    },
  }
}

/**
 * Apply a session result. `mode` is authoritative (the StudyItem.mode union
 * doesn't carry 'lesson', so the caller passes it explicitly).
 */
export async function applySession(
  payload: Payload,
  result: SessionResult,
  mode: StudyMode,
  now: Date = new Date(),
): Promise<SessionSummary> {
  let total = 0
  let correctCount = 0
  let incorrectCount = 0
  const misses: SessionSummary['misses'] = []
  const changes: SessionSummary['changes'] = []

  for (const item of result.items) {
    const card = (await payload.findByID({
      collection: 'kanjiCards',
      id: item.cardId,
      depth: 1,
    })) as KanjiCard | null
    if (!card) continue

    const kanjiChar = kanjiCharOf(card)

    // Compute the transition for this card.
    let transition: CardTransition
    if (mode === 'calibration') {
      transition = calibrationTransition(card, item.taskResults, now)
    } else if (mode === 'lesson') {
      transition = lessonTransition(card, now)
    } else {
      transition = reviewTransition(card, item.taskResults, now)
    }

    // Persist the card patch.
    await payload.update({
      collection: 'kanjiCards',
      id: item.cardId,
      data: transition.patch,
    })

    // Write one reviewLog per answered task.
    for (const ans of item.answers) {
      await payload.create({
        collection: 'reviewLogs',
        data: {
          card: item.cardId,
          kanjiChar,
          task: ans.task,
          anchorWord: ans.word ?? null,
          answer: ans.answer,
          correct: ans.correct,
          stageBefore: transition.stageBefore,
          stageAfter: transition.stageAfter,
          at: now.toISOString(),
        },
      })
    }

    // Summary accounting: the card is "correct" iff every answered task passed.
    const failedTasks = item.answers.filter((a) => !a.correct).map((a) => a.task)
    const itemCorrect = item.answers.length > 0 && failedTasks.length === 0
    total += 1
    if (itemCorrect) correctCount += 1
    else {
      incorrectCount += 1
      misses.push({ kanji: kanjiChar, tasks: [...new Set(failedTasks)] })
    }

    if (transition.stageAfter !== transition.stageBefore) {
      changes.push({
        kanji: kanjiChar,
        stageBefore: transition.stageBefore,
        stageAfter: transition.stageAfter,
        label: stageLabel(transition.stageAfter),
      })
    }
  }

  return { total, correct: correctCount, incorrect: incorrectCount, misses, changes }
}

// re-export for callers that want the next-review helper without re-importing srs.
export { nextReviewAt }
