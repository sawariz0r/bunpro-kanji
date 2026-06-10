import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { parseFuriganaJson } from './furigana'

const sampleJson = readFileSync(
  path.join(__dirname, '__fixtures__', 'JmdictFurigana.sample.json'),
  'utf-8',
)

describe('FuriganaIndex', () => {
  const index = parseFuriganaJson(sampleJson)

  it('indexes all entries', () => {
    // 6 entries (辛い has two readings → two entries)
    expect(index.size).toBe(6)
  })

  describe('lookup', () => {
    it('finds an exact (text, reading) match', () => {
      const e = index.lookup('降りる', 'おりる')!
      expect(e.reading).toBe('おりる')
      expect(e.furigana[0]).toEqual({ ruby: '降', rt: 'お' })
    })

    it('falls back to the first entry by text when reading is omitted', () => {
      const e = index.lookup('食べる')!
      expect(e.text).toBe('食べる')
    })

    it('falls back to text when the reading does not match exactly', () => {
      const e = index.lookup('降りる', 'まちがい')!
      expect(e.text).toBe('降りる')
    })

    it('disambiguates homographs by reading (辛い → からい vs つらい)', () => {
      expect(index.lookup('辛い', 'からい')!.furigana[0].rt).toBe('から')
      expect(index.lookup('辛い', 'つらい')!.furigana[0].rt).toBe('つら')
    })

    it('returns null on a complete miss', () => {
      expect(index.lookup('存在しない')).toBeNull()
    })
  })

  describe('readingForKanjiInWord', () => {
    it('降りる → 降 resolves to お (single-kanji segment, runLength 1)', () => {
      const r = index.readingForKanjiInWord('降りる', '降', 'おりる')!
      expect(r.reading).toBe('お')
      expect(r.runLength).toBe(1)
    })

    it('食べる → 食 resolves to た', () => {
      const r = index.readingForKanjiInWord('食べる', '食', 'たべる')!
      expect(r.reading).toBe('た')
      expect(r.runLength).toBe(1)
    })

    it('multi-kanji run 漢字: 漢 (and 字) yield the whole-run reading with runLength > 1', () => {
      // SPEC §9 open question: the dataset annotates the whole run with one rt.
      // We return the run reading and signal ambiguity via runLength > 1, so the
      // caller knows the per-kanji reading is NOT determinable here.
      const forKan = index.readingForKanjiInWord('漢字', '漢', 'かんじ')!
      const forJi = index.readingForKanjiInWord('漢字', '字', 'かんじ')!
      expect(forKan.reading).toBe('かんじ')
      expect(forKan.runLength).toBe(2)
      // Both kanji in the run resolve to the same whole-run reading.
      expect(forJi).toEqual(forKan)
    })

    it('returns null when the kanji is not in the word', () => {
      expect(index.readingForKanjiInWord('降りる', '猫', 'おりる')).toBeNull()
    })

    it('returns null when the word is not indexed at all', () => {
      expect(index.readingForKanjiInWord('存在しない', '存')).toBeNull()
    })
  })
})
