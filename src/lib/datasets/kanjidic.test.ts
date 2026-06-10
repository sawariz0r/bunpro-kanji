import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { lookupKanji, parseKanjidicXml } from './kanjidic'

const sampleXml = readFileSync(
  path.join(__dirname, '__fixtures__', 'kanjidic2.sample.xml'),
  'utf-8',
)

describe('parseKanjidicXml', () => {
  const map = parseKanjidicXml(sampleXml)

  it('indexes every <character> by its literal', () => {
    expect(map.size).toBe(4)
    expect([...map.keys()].sort()).toEqual(['字', '漢', '降', '食'].sort())
  })

  it('食 has on/kun readings and English-only meanings', () => {
    const e = lookupKanji(map, '食')!
    expect(e.char).toBe('食')
    // on'yomi (ja_on), pinyin is ignored
    expect(e.onyomi).toEqual(['ショク', 'ジキ'])
    // kun'yomi (ja_kun)
    expect(e.kunyomi).toContain('く.う')
    expect(e.kunyomi).toContain('た.べる')
    // English meanings only — the m_lang="fr"/"es" ones are skipped
    expect(e.meanings).toEqual(['eat', 'food'])
    expect(e.meanings).not.toContain('manger')
    expect(e.meanings).not.toContain('comer')
  })

  it('captures misc fields: grade, strokeCount, freqRank, jlpt (OLD scale)', () => {
    const e = lookupKanji(map, '食')!
    expect(e.grade).toBe(2)
    expect(e.strokeCount).toBe(9)
    expect(e.freqRank).toBe(377)
    expect(e.jlpt).toBe(3) // OLD 1-4 JLPT scale, stored verbatim
  })

  it('takes the first stroke_count when multiple are present', () => {
    const e = lookupKanji(map, '漢')!
    expect(e.strokeCount).toBe(13) // 漢 fixture has 13 then 14
  })

  it('handles a kanji with on-only readings (漢)', () => {
    const e = lookupKanji(map, '漢')!
    expect(e.onyomi).toEqual(['カン'])
    expect(e.kunyomi).toEqual([])
    expect(e.meanings).toEqual(['Sino-', 'China'])
  })

  it('lookupKanji returns null for an unknown char', () => {
    expect(lookupKanji(map, '猫')).toBeNull()
  })
})
