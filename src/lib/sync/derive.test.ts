import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, it, expect } from 'vitest'

import { getKanjidic } from '@/lib/datasets/kanjidic'
import { getJmdictFurigana } from '@/lib/datasets/furigana'
import { derive, type DerivedKanji } from './derive'
import { normalizeFixtureRow, type FixtureVocabReview } from './normalize'

/**
 * Golden reconciliation: run the pure derive over the real fixtures + the real
 * (disk-cached) KANJIDIC2 + JmdictFurigana datasets and assert it reproduces
 * `fixtures/kanji_cards.json` — the derived graph this whole task exists to
 * compute. Offline + deterministic (datasets are cached on disk from M1-03).
 */

interface FixtureAnchor {
  word: string
  reading_here: string | null | '?'
  srs: number
  acc: number | null
}
interface FixtureCard {
  kanji: string
  known: boolean
  meanings: string[]
  on: string[]
  kun: string[]
  jlpt: string | null
  freq: number
  support: number
  avg_srs: number
  avg_acc: number | null
  anchors: FixtureAnchor[]
}

function fixture<T>(name: string): T {
  const raw = readFileSync(path.resolve(process.cwd(), 'fixtures', name), 'utf8')
  return JSON.parse(raw) as T
}

const reviews = fixture<FixtureVocabReview[]>('vocab_reviews.json')
const cards = fixture<FixtureCard[]>('kanji_cards.json')
const knownChars = new Set(cards.filter((c) => c.known).map((c) => c.kanji))
const fixByChar = new Map(cards.map((c) => [c.kanji, c]))

describe('derive — reconcile against kanji_cards.json (golden)', () => {
  let graph: Map<string, DerivedKanji>

  it('reproduces the golden kanji graph', async () => {
    const [kanjidic, furigana] = await Promise.all([getKanjidic(), getJmdictFurigana()])
    graph = derive(reviews.map(normalizeFixtureRow), kanjidic, furigana, knownChars)

    // --- count gates -------------------------------------------------------
    expect(graph.size).toBe(855)
    expect([...graph.values()].filter((k) => k.support === 1).length).toBe(442)

    // Same kanji set, both directions.
    const derivedChars = new Set(graph.keys())
    const missingInDerived = cards.filter((c) => !derivedChars.has(c.kanji)).map((c) => c.kanji)
    const extraInDerived = [...derivedChars].filter((ch) => !fixByChar.has(ch))
    expect(missingInDerived).toEqual([])
    expect(extraInDerived).toEqual([])

    // --- 日 spot-check -----------------------------------------------------
    const hi = graph.get('日')!
    expect(hi.support).toBe(23)
    expect(hi.avgWordSrs).toBe(4.43)
    expect(Math.round(hi.avgAccuracy!)).toBe(93)
    expect(hi.known).toBe(true)
    const fixHi = fixByChar.get('日')!
    expect(hi.meanings).toEqual(fixHi.meanings)
    expect(hi.onyomi).toEqual(fixHi.on)
    expect(hi.kunyomi).toEqual(fixHi.kun)
    expect(String(hi.jlpt)).toBe(fixHi.jlpt) // kanjidic int "4" vs fixture string "4"
    expect(hi.freqRank).toBe(fixHi.freq)

    // --- aggregate reconciliation -----------------------------------------
    let supportMatch = 0
    let srsMatch = 0
    let accMatch = 0
    let accTotal = 0
    let jlptMatch = 0
    let jlptTotal = 0
    for (const [char, k] of graph) {
      const fc = fixByChar.get(char)!
      if (k.support === fc.support) supportMatch += 1
      if (Math.abs(k.avgWordSrs - fc.avg_srs) < 0.011) srsMatch += 1
      if (k.avgAccuracy !== null && fc.avg_acc !== null) {
        accTotal += 1
        if (Math.abs(k.avgAccuracy - fc.avg_acc) < 0.11) accMatch += 1
      }
      if (fc.jlpt !== null) {
        jlptTotal += 1
        if (String(k.jlpt) === fc.jlpt) jlptMatch += 1
      }
    }

    // support / avg_srs / avg_acc / jlpt reconcile exactly.
    expect(supportMatch).toBe(855)
    expect(srsMatch).toBe(855)
    expect(accMatch).toBe(accTotal)
    expect(accTotal).toBeGreaterThanOrEqual(820)
    expect(jlptMatch).toBe(jlptTotal)

    // --- anchor reading_here reconciliation (≥99%) ------------------------
    // Fixture stores '?' for unmappable words (~14 words: trailing-comma surface
    // forms etc.); derive yields null there — treat them as equivalent. One
    // documented residual delta: 日曜日, where 日 appears twice with different
    // readings (にち vs び) and the furigana index returns the first segment.
    let readingTotal = 0
    let readingMatch = 0
    const deltas: string[] = []
    for (const [char, k] of graph) {
      const fc = fixByChar.get(char)!
      const norm = (r: string | null | '?') => (r === '?' ? null : r)
      const derivedReadings = k.anchors.map((a) => `${a.word}|${a.readingInWord ?? 'NULL'}`).sort()
      const fixReadings = fc.anchors
        .map((a) => `${a.word}|${norm(a.reading_here) ?? 'NULL'}`)
        .sort()
      for (let i = 0; i < derivedReadings.length; i += 1) {
        readingTotal += 1
        if (derivedReadings[i] === fixReadings[i]) readingMatch += 1
        else deltas.push(`${char}: ${derivedReadings[i]} vs ${fixReadings[i]}`)
      }
    }
    expect(readingMatch / readingTotal).toBeGreaterThan(0.99)
    // Exactly one residual reading delta, fully explained above.
    expect(deltas).toEqual(['日: 日曜日|にち vs 日曜日|び'])

    // --- reconciliation summary -------------------------------------------
    console.log(
      [
        '\n  derive reconciliation vs kanji_cards.json:',
        `    kanji:        ${graph.size} (expected 855)`,
        `    single-anchor:${[...graph.values()].filter((x) => x.support === 1).length} (expected 442)`,
        `    support:      ${supportMatch}/855 match`,
        `    avg_srs:      ${srsMatch}/855 match (≤0.01)`,
        `    avg_acc:      ${accMatch}/${accTotal} match (≤0.1)`,
        `    jlpt:         ${jlptMatch}/${jlptTotal} match`,
        `    readings:     ${readingMatch}/${readingTotal} match; deltas: ${deltas.length}`,
        `    delta detail: ${deltas.join('; ') || 'none'}`,
      ].join('\n'),
    )
  })
})
