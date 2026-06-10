/**
 * The pure derive core (SPEC §5 "Derived per kanji", §6 "Seeding math"). No DB,
 * no network — just `NormalizedVocab[]` + the open datasets + the known-kanji
 * set → an in-memory kanji graph. This is exactly what the reconciliation test
 * checks against `fixtures/kanji_cards.json`.
 */

import { DATASETS, SEED, SRS_GROUP_ORDINAL, type SrsGroup } from '@/config'
import type { KanjidicEntry, KanjidicMap } from '@/lib/datasets/kanjidic'
import type { FuriganaIndex } from '@/lib/datasets/furigana'
import type { NormalizedVocab } from './normalize'

/** Where a derived anchor reading came from. */
export type AnchorSource = 'jmdict' | 'bunpro' | 'none'

/** One word that contains the kanji, with the kanji's reading in that word. */
export interface DerivedAnchor {
  bunproReviewableId: number
  word: string
  /** Reading the kanji takes in this word, or null if unresolved. */
  readingInWord: string | null
  source: AnchorSource
  /** SRS ordinal of the word (beginner=1 … master=5). */
  srs: number
  /** Word accuracy (null for barely-studied items). */
  acc: number | null
}

/** A fully derived kanji node: kanjidic fields + aggregates + seed stage. */
export interface DerivedKanji {
  char: string
  meanings: string[]
  onyomi: string[]
  kunyomi: string[]
  jlpt?: number
  freqRank?: number
  strokeCount?: number
  grade?: number
  known: boolean
  anchors: DerivedAnchor[]
  /** # of anchor words. */
  support: number
  /** mean(anchor.srs), 2 dp. */
  avgWordSrs: number
  /** mean(anchor.acc ignoring nulls), 1 dp; null if all null. */
  avgAccuracy: number | null
  /** K from the seeding formula (SPEC §6), 0..1. */
  k: number
  /** Provisional stage seeded from K + known signal. */
  seedStage: number
}

const EMPTY_KANJIDIC: KanjidicEntry = {
  char: '',
  meanings: [],
  onyomi: [],
  kunyomi: [],
}

/** Extract the unique kanji characters in a word (CJK + Ext A, per DATASETS.kanjiRegex). */
export function extractKanji(word: string): string[] {
  const seen = new Set<string>()
  for (const ch of word) {
    if (DATASETS.kanjiRegex.test(ch)) seen.add(ch)
  }
  return [...seen]
}

function round(value: number, dp: number): number {
  const f = 10 ** dp
  return Math.round(value * f) / f
}

/** Seeding K (SPEC §6): (avgWordSrs/5) * (avgAccuracy%/100) * min(support,cap)/cap. */
function computeK(avgWordSrs: number, avgAccuracy: number | null, support: number): number {
  const accFraction = avgAccuracy === null ? SEED.nullAccuracy : avgAccuracy / 100
  const supportFactor = Math.min(support, SEED.supportCap) / SEED.supportCap
  return (avgWordSrs / 5) * accFraction * supportFactor
}

/** Map K + known signal → provisional seedStage (SPEC §6, config SEED.thresholds). */
function seedStageFor(k: number, support: number, known: boolean): number {
  if (known) return SEED.bunproKnownStage
  if (k >= SEED.thresholds.high.minK && support >= SEED.thresholds.high.minSupport) {
    return SEED.thresholds.high.stage
  }
  if (k >= SEED.thresholds.mid.minK) return SEED.thresholds.mid.stage
  return SEED.defaultStage
}

interface PendingAnchor {
  bunproReviewableId: number
  word: string
  kana?: string
  srs: number
  acc: number | null
}

/**
 * Build the kanji graph from normalized vocab. Pure.
 *
 * @param vocab        normalized vocab items (live or fixture)
 * @param kanjidic     KANJIDIC2 map for meanings/readings/jlpt/freq/strokes/grade
 * @param furigana     JmdictFurigana index for per-word kanji readings
 * @param knownChars   kanji marked known via Bunpro user_furigana
 */
export function derive(
  vocab: NormalizedVocab[],
  kanjidic: KanjidicMap,
  furigana: FuriganaIndex,
  knownChars: Set<string>,
): Map<string, DerivedKanji> {
  // Group raw anchor data per kanji char first (so reading resolution can use kana).
  const pending = new Map<string, PendingAnchor[]>()
  for (const v of vocab) {
    const srs = SRS_GROUP_ORDINAL[v.srsGroup as SrsGroup]
    for (const ch of extractKanji(v.word)) {
      const list = pending.get(ch)
      const anchor: PendingAnchor = {
        bunproReviewableId: v.bunproReviewableId,
        word: v.word,
        kana: v.kana,
        srs,
        acc: v.accuracy,
      }
      if (list) list.push(anchor)
      else pending.set(ch, [anchor])
    }
  }

  const graph = new Map<string, DerivedKanji>()
  for (const [char, rawAnchors] of pending) {
    const kd = kanjidic.get(char) ?? { ...EMPTY_KANJIDIC, char }

    const anchors: DerivedAnchor[] = rawAnchors.map((a) => {
      const hit = furigana.readingForKanjiInWord(a.word, char, a.kana)
      return {
        bunproReviewableId: a.bunproReviewableId,
        word: a.word,
        readingInWord: hit?.reading ?? null,
        source: hit ? 'jmdict' : 'none',
        srs: a.srs,
        acc: a.acc,
      }
    })

    const support = anchors.length
    const avgWordSrs = round(anchors.reduce((s, a) => s + a.srs, 0) / support, 2)
    const accs = anchors.map((a) => a.acc).filter((a): a is number => a !== null)
    const avgAccuracy = accs.length ? round(accs.reduce((s, a) => s + a, 0) / accs.length, 1) : null
    const known = knownChars.has(char)
    const k = computeK(avgWordSrs, avgAccuracy, support)
    const seedStage = seedStageFor(k, support, known)

    graph.set(char, {
      char,
      meanings: kd.meanings,
      onyomi: kd.onyomi,
      kunyomi: kd.kunyomi,
      jlpt: kd.jlpt,
      freqRank: kd.freqRank,
      strokeCount: kd.strokeCount,
      grade: kd.grade,
      known,
      anchors,
      support,
      avgWordSrs,
      avgAccuracy,
      k,
      seedStage,
    })
  }

  return graph
}
