import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { describe, it, beforeAll, afterAll, expect } from 'vitest'

import { LESSONS } from '@/config'
import {
  buildCalibrationQueue,
  buildLessonBatch,
  applySession,
} from '@/lib/study'
import type { Kanji, KanjiCard } from '@/payload-types'

let payload: Payload

// Throwaway docs created in-test so we never mutate the seeded deck permanently.
const created: { kanji?: Kanji; card?: KanjiCard } = {}

describe('study backend (integration)', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  afterAll(async () => {
    // Clean up logs + card + kanji we created.
    if (created.card) {
      await payload.delete({
        collection: 'reviewLogs',
        where: { card: { equals: created.card.id } },
      })
      await payload.delete({ collection: 'kanjiCards', id: created.card.id }).catch(() => {})
    }
    if (created.kanji) {
      await payload.delete({ collection: 'kanji', id: created.kanji.id }).catch(() => {})
    }
  })

  it('calibration queue covers the provisionally-seeded deck', async () => {
    const queue = await buildCalibrationQueue(payload)
    expect(queue.length).toBeGreaterThan(200)
    for (const item of queue) {
      expect(item.seedStage).toBeGreaterThan(0)
      expect(item.calibrated).toBe(false)
      expect(item.mode).toBe('calibration')
      // Calibration always leads with a meaning task.
      expect(item.tasks[0].type).toBe('meaning')
    }
  })

  it('lesson batch respects size and (support desc) ranking', async () => {
    const batch = await buildLessonBatch(payload)
    expect(batch.length).toBeLessThanOrEqual(LESSONS.batchSize)

    if (batch.length > 1) {
      // Re-fetch the kanji docs to verify support is non-increasing.
      const supports: number[] = []
      for (const item of batch) {
        const { docs } = await payload.find({
          collection: 'kanji',
          where: { char: { equals: item.kanji } },
          limit: 1,
        })
        supports.push((docs[0] as Kanji | undefined)?.support ?? -1)
      }
      for (let i = 1; i < supports.length; i++) {
        expect(supports[i]).toBeLessThanOrEqual(supports[i - 1])
      }
    }
  })

  it('applySession (calibration pass) flips calibrated and sets stage, and logs', async () => {
    // Create a throwaway kanji + provisionally-seeded card.
    const kanji = (await payload.create({
      collection: 'kanji',
      data: {
        char: '𫝆test', // unlikely to collide with the seeded deck
        meanings: ['testmeaning'],
        onyomi: ['テスト'],
        kunyomi: [],
      },
    })) as Kanji
    created.kanji = kanji

    const card = (await payload.create({
      collection: 'kanjiCards',
      data: {
        kanji: kanji.id,
        kanjiChar: kanji.char,
        stage: 5,
        seedStage: 5,
        calibrated: false,
      },
    })) as KanjiCard
    created.card = card

    const summary = await applySession(
      payload,
      {
        items: [
          {
            cardId: card.id,
            taskResults: { meaning: true, reading: true },
            answers: [
              { task: 'meaning', answer: 'testmeaning', correct: true },
              { task: 'reading', answer: 'てすと', correct: true, word: 'テスト語' },
            ],
          },
        ],
      },
      'calibration',
    )

    expect(summary.total).toBe(1)
    expect(summary.correct).toBe(1)

    const after = (await payload.findByID({
      collection: 'kanjiCards',
      id: card.id,
    })) as KanjiCard
    expect(after.calibrated).toBe(true)
    expect(after.stage).toBe(5) // confirmed at seedStage
    expect(after.nextReviewAt).toBeTruthy()

    const { totalDocs } = await payload.find({
      collection: 'reviewLogs',
      where: { card: { equals: card.id } },
      limit: 0,
    })
    expect(totalDocs).toBe(2)
  })

  it('applySession (calibration fail) demotes to apprentice', async () => {
    if (!created.card) throw new Error('no card')
    // Reset the throwaway card back to uncalibrated for this case.
    await payload.update({
      collection: 'kanjiCards',
      id: created.card.id,
      data: { calibrated: false, stage: 5, seedStage: 5 },
    })

    await applySession(
      payload,
      {
        items: [
          {
            cardId: created.card.id,
            taskResults: { meaning: false, reading: true },
            answers: [
              { task: 'meaning', answer: 'wrong', correct: false },
              { task: 'reading', answer: 'てすと', correct: true },
            ],
          },
        ],
      },
      'calibration',
    )

    const after = (await payload.findByID({
      collection: 'kanjiCards',
      id: created.card.id,
    })) as KanjiCard
    expect(after.calibrated).toBe(true)
    expect(after.stage).toBe(1) // CALIBRATION.demoteStage
  })
})
