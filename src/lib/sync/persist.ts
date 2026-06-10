/**
 * Persist a derived kanji graph + its source vocab into Payload (Local API).
 * Idempotent: re-running produces the same DB state, never duplicates.
 *
 * Rules (SPEC §4/§5, task M1-04):
 *  - vocab: upsert by `bunproReviewableId`. Words present in the source are
 *    refreshed + un-staled; words absent from the source are kept but flagged
 *    `stale` (we never delete a word that left Bunpro).
 *  - kanji: upsert by `char`; refresh kanjidic fields + derived stats every run.
 *  - anchors: fully rebuilt per kanji from the derived graph.
 *  - kanjiCards: one per kanji. On FIRST creation seed `stage = seedStage`,
 *    `seedStage`, `calibrated = false`. On an existing card, NEVER clobber live
 *    SRS progress — only `seedStage` is refreshed (stats follow the kanji doc).
 */

import type { Payload } from 'payload'

import type { DerivedKanji } from './derive'
import type { NormalizedVocab } from './normalize'

export interface PersistCounts {
  vocab: number
  vocabStale: number
  kanji: number
  anchors: number
  kanjiCards: number
  newCards: number
}

const BATCH = { limit: 0, pagination: false, depth: 0 } as const

export async function persist(
  payload: Payload,
  vocab: NormalizedVocab[],
  graph: Map<string, DerivedKanji>,
  now: Date = new Date(),
): Promise<PersistCounts> {
  const nowIso = now.toISOString()

  // --- vocab upsert by bunproReviewableId ----------------------------------
  const existingVocab = await payload.find({ collection: 'vocab', ...BATCH })
  const vocabIdByReviewable = new Map<number, string>()
  for (const doc of existingVocab.docs) {
    vocabIdByReviewable.set(doc.bunproReviewableId, doc.id)
  }

  const sourceReviewableIds = new Set<number>()
  for (const v of vocab) {
    sourceReviewableIds.add(v.bunproReviewableId)
    const data = {
      bunproReviewableId: v.bunproReviewableId,
      word: v.word,
      kana: v.kana ?? null,
      meaning: v.meaning,
      jlpt: v.jlpt,
      srsGroup: v.srsGroup,
      streak: v.streak,
      accuracy: v.accuracy,
      timesStudied: v.timesStudied,
      nextReview: v.nextReview,
      slug: v.slug || null,
      lastSyncedAt: nowIso,
      stale: false,
      staleSince: null,
    }
    const existingId = vocabIdByReviewable.get(v.bunproReviewableId)
    if (existingId) {
      await payload.update({ collection: 'vocab', id: existingId, data, depth: 0 })
    } else {
      const created = await payload.create({ collection: 'vocab', data, depth: 0 })
      vocabIdByReviewable.set(v.bunproReviewableId, created.id)
    }
  }

  // Flag vocab that left Bunpro (kept, not deleted). Only stamp newly-stale.
  let vocabStale = 0
  for (const doc of existingVocab.docs) {
    if (sourceReviewableIds.has(doc.bunproReviewableId)) continue
    vocabStale += 1
    if (doc.stale) continue
    await payload.update({
      collection: 'vocab',
      id: doc.id,
      data: { stale: true, staleSince: nowIso },
      depth: 0,
    })
  }

  // --- kanji upsert by char + derived stats --------------------------------
  const existingKanji = await payload.find({ collection: 'kanji', ...BATCH })
  const kanjiIdByChar = new Map<string, string>()
  for (const doc of existingKanji.docs) kanjiIdByChar.set(doc.char, doc.id)

  for (const [char, k] of graph) {
    const data = {
      char,
      meanings: k.meanings,
      onyomi: k.onyomi,
      kunyomi: k.kunyomi,
      jlpt: k.jlpt ?? null,
      freqRank: k.freqRank ?? null,
      strokeCount: k.strokeCount ?? null,
      grade: k.grade ?? null,
      bunproKnown: k.known,
      support: k.support,
      avgWordSrs: k.avgWordSrs,
      avgAccuracy: k.avgAccuracy,
    }
    const existingId = kanjiIdByChar.get(char)
    if (existingId) {
      await payload.update({ collection: 'kanji', id: existingId, data, depth: 0 })
    } else {
      const created = await payload.create({ collection: 'kanji', data, depth: 0 })
      kanjiIdByChar.set(char, created.id)
    }
  }

  // --- anchors: rebuild per kanji ------------------------------------------
  // Wipe existing anchors for the kanji we're about to rebuild, then recreate.
  const existingAnchors = await payload.find({ collection: 'anchors', ...BATCH })
  for (const doc of existingAnchors.docs) {
    await payload.delete({ collection: 'anchors', id: doc.id })
  }

  let anchorCount = 0
  for (const [char, k] of graph) {
    const kanjiId = kanjiIdByChar.get(char)
    if (!kanjiId) continue
    for (const a of k.anchors) {
      const vocabId = vocabIdByReviewable.get(a.bunproReviewableId)
      if (!vocabId) continue
      await payload.create({
        collection: 'anchors',
        data: {
          kanji: kanjiId,
          kanjiChar: char,
          vocab: vocabId,
          readingInWord: a.readingInWord,
          source: a.source,
        },
        depth: 0,
      })
      anchorCount += 1
    }
  }

  // --- kanjiCards: seed on first creation, preserve SRS on existing ---------
  const existingCards = await payload.find({ collection: 'kanjiCards', ...BATCH })
  const cardIdByChar = new Map<string, string>()
  for (const doc of existingCards.docs) cardIdByChar.set(doc.kanjiChar ?? '', doc.id)

  let cardCount = 0
  let newCards = 0
  for (const [char, k] of graph) {
    const kanjiId = kanjiIdByChar.get(char)
    if (!kanjiId) continue
    cardCount += 1
    const existingId = cardIdByChar.get(char)
    if (existingId) {
      // Existing card: refresh only the seed signal; never touch live SRS state.
      await payload.update({
        collection: 'kanjiCards',
        id: existingId,
        data: { seedStage: k.seedStage },
        depth: 0,
      })
    } else {
      await payload.create({
        collection: 'kanjiCards',
        data: {
          kanji: kanjiId,
          kanjiChar: char,
          stage: k.seedStage,
          seedStage: k.seedStage,
          calibrated: false,
        },
        depth: 0,
      })
      newCards += 1
    }
  }

  return {
    vocab: vocab.length,
    vocabStale,
    kanji: graph.size,
    anchors: anchorCount,
    kanjiCards: cardCount,
    newCards,
  }
}
