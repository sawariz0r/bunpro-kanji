/**
 * Study-queue builders (server-only; STUDY.md contract).
 *
 * Uses the Payload Local API + JmdictFurigana to assemble `StudyItem[]` for the
 * three study modes:
 *  - `buildReviewQueue`   — due, calibrated cards (SRS reviews).
 *  - `buildCalibrationQueue` — provisionally-seeded cards (first review verifies).
 *  - `buildLessonBatch`   — unlearned cards, ranked for teaching.
 *
 * Whole-word readings come from JmdictFurigana (`lookup(word)?.reading`),
 * falling back to `Vocab.kana`. If neither resolves, the reading task degrades
 * away (the meaning task still runs) per STUDY.md.
 */

import type { Payload } from 'payload'

import { LESSONS, READING_CONTRAST } from '@/config'
import type { Anchor, Kanji, KanjiCard, Setting, Vocab } from '@/payload-types'
import { isDue } from '@/lib/srs'
import { getJmdictFurigana, type FuriganaIndex } from '@/lib/datasets/furigana'

import { srsGroupLabel, srsGroupOrdinal } from './labels'
import type { AnchorView, StudyItem, StudyTask } from './types'

/** An anchor joined to its vocab + resolved whole-word reading. */
interface ResolvedAnchor {
  anchor: Anchor
  vocab: Vocab | null
  view: AnchorView
}

function asArray<T>(v: T[] | null | undefined): T[] {
  return Array.isArray(v) ? v : []
}

/** djb2 string hash → unsigned 32-bit int. Deterministic, dependency-free. */
function hash(s: string): number {
  let h = 5381
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) | 0
  }
  return h >>> 0
}

/** Days since the Unix epoch in UTC — the rotation clock for reading anchors. */
function dayNumber(now: Date): number {
  return Math.floor(now.getTime() / 86_400_000)
}

/** Resolve a word's whole-word reading: JmdictFurigana first, then Vocab.kana. */
function resolveWholeReading(
  furigana: FuriganaIndex,
  word: string,
  vocab: Vocab | null,
): string | null {
  const fromDataset = furigana.lookup(word)?.reading
  if (fromDataset) return fromDataset
  if (vocab?.kana) return vocab.kana
  return null
}

/**
 * Load every anchor for a kanji char (joined to vocab) and build its
 * `AnchorView`, resolving whole-word readings. Returned in a stable order
 * (Mongo insertion order) so rotation is deterministic.
 */
async function loadResolvedAnchors(
  payload: Payload,
  furigana: FuriganaIndex,
  kanjiChar: string,
): Promise<ResolvedAnchor[]> {
  const { docs } = await payload.find({
    collection: 'anchors',
    where: { kanjiChar: { equals: kanjiChar } },
    depth: 1,
    limit: 0,
    pagination: false,
  })

  return (docs as Anchor[]).map((anchor) => {
    const vocab = typeof anchor.vocab === 'object' ? (anchor.vocab as Vocab) : null
    const word = vocab?.word ?? ''
    const wholeReading = resolveWholeReading(furigana, word, vocab)
    const view: AnchorView = {
      word,
      wholeReading,
      readingInWord: anchor.readingInWord ?? null,
      meaning: vocab?.meaning ?? '',
      srsGroup: vocab?.srsGroup ?? '',
      srsLabel: srsGroupLabel(vocab?.srsGroup),
      accuracy: vocab?.accuracy ?? null,
    }
    return { anchor, vocab, view }
  })
}

/** Distinct, non-null `readingInWord` values among a kanji's anchors. */
function distinctReadingsInWord(anchors: ResolvedAnchor[]): string[] {
  const set = new Set<string>()
  for (const a of anchors) {
    if (a.anchor.readingInWord) set.add(a.anchor.readingInWord)
  }
  return [...set]
}

/**
 * Build a meaning task. Always present.
 */
function meaningTask(): StudyTask {
  return { type: 'meaning' }
}

/**
 * Build a reading task for a chosen anchor, or `null` if no anchor has a
 * resolvable whole-word reading (degrade — the card keeps its meaning task).
 */
function readingTaskFor(anchor: ResolvedAnchor | undefined): StudyTask | null {
  if (!anchor || !anchor.view.wholeReading || !anchor.view.word) return null
  return {
    type: 'reading',
    word: anchor.view.word,
    acceptableReadings: [anchor.view.wholeReading],
  }
}

/**
 * Pick which anchor to use for the reading task by deterministic rotation, so
 * different anchor words surface on different days for the same card. Only
 * anchors with a resolvable whole-word reading are eligible.
 */
function pickReadingAnchor(
  anchors: ResolvedAnchor[],
  cardId: string,
  now: Date,
): ResolvedAnchor | undefined {
  const eligible = anchors.filter((a) => a.view.wholeReading && a.view.word)
  if (eligible.length === 0) return undefined
  const idx = (dayNumber(now) + hash(cardId)) % eligible.length
  return eligible[idx]
}

/**
 * Build a contrast task (two reading sub-prompts with different readings) when
 * the card is eligible: stage ≥ READING_CONTRAST.minStage AND the kanji has
 * ≥ READING_CONTRAST.minDistinctReadings distinct `readingInWord`. Returns
 * `null` when not eligible or when two distinctly-reading words can't both be
 * resolved to whole-word readings.
 */
function contrastTaskFor(
  anchors: ResolvedAnchor[],
  stage: number,
  cardId: string,
  now: Date,
): StudyTask | null {
  if (stage < READING_CONTRAST.minStage) return null
  const distinct = distinctReadingsInWord(anchors)
  if (distinct.length < READING_CONTRAST.minDistinctReadings) return null

  // Pick two anchors whose readingInWord differ, both with a whole reading.
  const eligible = anchors.filter(
    (a) => a.anchor.readingInWord && a.view.wholeReading && a.view.word,
  )
  if (eligible.length < 2) return null

  const offset = (dayNumber(now) + hash(cardId)) % eligible.length
  const rotated = [...eligible.slice(offset), ...eligible.slice(0, offset)]
  const first = rotated[0]
  const second = rotated.find((a) => a.anchor.readingInWord !== first.anchor.readingInWord)
  if (!second) return null

  return {
    type: 'contrast',
    word: first.view.word,
    acceptableReadings: [first.view.wholeReading as string],
    word2: second.view.word,
    acceptableReadings2: [second.view.wholeReading as string],
  }
}

/**
 * Assemble a `StudyItem` from a card + its kanji + resolved anchors for a given
 * mode. The caller picks which tasks to attach (review vs. calibration differ).
 */
function cardToStudyItem(
  card: KanjiCard,
  kanji: Kanji,
  anchors: ResolvedAnchor[],
  mode: 'review' | 'calibration',
  tasks: StudyTask[],
): StudyItem {
  return {
    cardId: card.id,
    kanji: kanji.char,
    meanings: asArray(kanji.meanings),
    synonyms: [],
    onyomi: asArray(kanji.onyomi),
    kunyomi: asArray(kanji.kunyomi),
    stage: card.stage ?? 0,
    seedStage: card.seedStage ?? 0,
    calibrated: card.calibrated ?? false,
    mode,
    tasks,
    anchors: anchors.map((a) => a.view),
  }
}

/** Fisher–Yates shuffle (in place, returns the same array). */
function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function kanjiOf(card: KanjiCard): Kanji | null {
  return typeof card.kanji === 'object' ? (card.kanji as Kanji) : null
}

/** Start of the current UTC day — the rollover clock for the daily lesson cap. */
function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
}

/**
 * Resolve the user's lesson sizing from the `settings` global, falling back to
 * the config defaults. Returns positive ints (defends against bad stored data).
 */
async function lessonSizing(payload: Payload): Promise<{ batchSize: number; dailyCap: number }> {
  let batchSize: number = LESSONS.batchSize
  let dailyCap: number = LESSONS.dailyCap
  try {
    const s = (await payload.findGlobal({ slug: 'settings' })) as Setting | null
    if (s) {
      if (Number.isInteger(s.lessonBatchSize) && s.lessonBatchSize > 0) {
        batchSize = s.lessonBatchSize
      }
      if (Number.isInteger(s.dailyLessonCap) && s.dailyLessonCap > 0) {
        dailyCap = s.dailyLessonCap
      }
    }
  } catch {
    // Settings global unavailable — fall back to config defaults.
  }
  return { batchSize, dailyCap }
}

/** New kanji learned today (UTC): cards whose `unlockedAt` is today or later. */
async function lessonsLearnedToday(payload: Payload, now: Date): Promise<number> {
  const { totalDocs } = await payload.find({
    collection: 'kanjiCards',
    where: { unlockedAt: { greater_than_equal: startOfUtcDay(now).toISOString() } },
    limit: 0,
    depth: 0,
  })
  return totalDocs
}

// ---------------------------------------------------------------------------
// Public builders
// ---------------------------------------------------------------------------

/**
 * Review queue: calibrated cards at stage 1..8 that are due now. Each item gets
 * a meaning task, a reading task (rotated anchor, degrade if unresolvable), and
 * a contrast task when eligible. Shuffled.
 */
export async function buildReviewQueue(
  payload: Payload,
  limit?: number,
  now: Date = new Date(),
): Promise<StudyItem[]> {
  const { docs } = await payload.find({
    collection: 'kanjiCards',
    where: {
      and: [
        { calibrated: { equals: true } },
        { stage: { greater_than_equal: 1 } },
        { stage: { less_than_equal: 8 } },
        { nextReviewAt: { less_than_equal: now.toISOString() } },
      ],
    },
    depth: 1,
    limit: 0,
    pagination: false,
  })

  const furigana = await getJmdictFurigana()
  const items: StudyItem[] = []

  for (const card of docs as KanjiCard[]) {
    const kanji = kanjiOf(card)
    if (!kanji) continue
    // Defensive: isDue mirrors the query, guards clock skew / null guards.
    if (!isDue({ nextReviewAt: card.nextReviewAt ?? null }, now)) continue

    const anchors = await loadResolvedAnchors(payload, furigana, kanji.char)
    const stage = card.stage ?? 0

    const tasks: StudyTask[] = [meaningTask()]
    const reading = readingTaskFor(pickReadingAnchor(anchors, card.id, now))
    if (reading) tasks.push(reading)
    const contrast = contrastTaskFor(anchors, stage, card.id, now)
    if (contrast) tasks.push(contrast)

    items.push(cardToStudyItem(card, kanji, anchors, 'review', tasks))
  }

  shuffle(items)
  return typeof limit === 'number' ? items.slice(0, limit) : items
}

/**
 * Calibration queue: provisionally-seeded cards (`calibrated=false &&
 * seedStage>0`). Tasks are ALWAYS [meaning, reading] (reading skipped only when
 * no anchor reading resolves).
 */
export async function buildCalibrationQueue(
  payload: Payload,
  limit?: number,
  now: Date = new Date(),
): Promise<StudyItem[]> {
  const { docs } = await payload.find({
    collection: 'kanjiCards',
    where: {
      and: [{ calibrated: { equals: false } }, { seedStage: { greater_than: 0 } }],
    },
    depth: 1,
    limit: 0,
    pagination: false,
  })

  const furigana = await getJmdictFurigana()
  const items: StudyItem[] = []

  for (const card of docs as KanjiCard[]) {
    const kanji = kanjiOf(card)
    if (!kanji) continue

    const anchors = await loadResolvedAnchors(payload, furigana, kanji.char)
    const tasks: StudyTask[] = [meaningTask()]
    const reading = readingTaskFor(pickReadingAnchor(anchors, card.id, now))
    if (reading) tasks.push(reading)

    items.push(cardToStudyItem(card, kanji, anchors, 'calibration', tasks))
  }

  shuffle(items)
  return typeof limit === 'number' ? items.slice(0, limit) : items
}

/**
 * Lesson batch: unlearned cards (`seedStage===0 && !calibrated &&
 * unlockedAt==null`), ranked by (support desc, avgWordSrs desc, freqRank asc),
 * sliced to the effective limit. The limit honours the Settings global:
 *   limit = max(0, min(lessonBatchSize, dailyLessonCap − lessonsLearnedToday))
 * (both prefs fall back to the LESSONS config defaults). Items carry teaching
 * data (meanings, on/kun, anchors) plus a [meaning, reading] task pair for the
 * post-teach quiz.
 */
export async function buildLessonBatch(
  payload: Payload,
  now: Date = new Date(),
): Promise<StudyItem[]> {
  const { batchSize, dailyCap } = await lessonSizing(payload)
  const learnedToday = await lessonsLearnedToday(payload, now)
  const limit = Math.max(0, Math.min(batchSize, dailyCap - learnedToday))
  if (limit === 0) return []

  const { docs } = await payload.find({
    collection: 'kanjiCards',
    where: {
      and: [
        { seedStage: { equals: 0 } },
        { calibrated: { equals: false } },
        { unlockedAt: { equals: null } },
      ],
    },
    depth: 1,
    limit: 0,
    pagination: false,
  })

  const cards = (docs as KanjiCard[]).filter((c) => kanjiOf(c) != null)

  // Rank by (support desc, avgWordSrs desc, freqRank asc). Nulls sort last.
  cards.sort((a, b) => {
    const ka = kanjiOf(a) as Kanji
    const kb = kanjiOf(b) as Kanji
    const support = (kb.support ?? -1) - (ka.support ?? -1)
    if (support !== 0) return support
    const avg = (kb.avgWordSrs ?? -1) - (ka.avgWordSrs ?? -1)
    if (avg !== 0) return avg
    const fa = ka.freqRank ?? Number.MAX_SAFE_INTEGER
    const fb = kb.freqRank ?? Number.MAX_SAFE_INTEGER
    return fa - fb
  })

  const batch = cards.slice(0, limit)

  const furigana = await getJmdictFurigana()
  const items: StudyItem[] = []

  for (const card of batch) {
    const kanji = kanjiOf(card) as Kanji
    const anchors = await loadResolvedAnchors(payload, furigana, kanji.char)
    const tasks: StudyTask[] = [meaningTask()]
    const reading = readingTaskFor(pickReadingAnchor(anchors, card.id, now))
    if (reading) tasks.push(reading)

    // Lessons render with mode 'calibration' shape (StudyItem.mode is the
    // review|calibration union); the lesson flow is driven by the server-action
    // entry point + applySession(mode='lesson'), not by this field.
    items.push(cardToStudyItem(card, kanji, anchors, 'calibration', tasks))
  }

  return items
}

export { srsGroupOrdinal }
