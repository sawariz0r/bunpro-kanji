import { describe, it, expect } from 'vitest'

import {
  normalizeMeaning,
  normalizeReading,
  levenshtein,
  checkMeaning,
  checkReading,
} from './check'

describe('normalizeMeaning', () => {
  it('lowercases, trims, collapses spaces, strips punctuation', () => {
    expect(normalizeMeaning('  To Eat! ')).toBe('to eat')
    expect(normalizeMeaning('person/people')).toBe('person people')
    expect(normalizeMeaning('north-east')).toBe('north east')
  })
})

describe('levenshtein', () => {
  it('computes standard edit distance', () => {
    expect(levenshtein('', '')).toBe(0)
    expect(levenshtein('abc', 'abc')).toBe(0)
    expect(levenshtein('kitten', 'sitting')).toBe(3)
    expect(levenshtein('flaw', 'lawn')).toBe(2)
    expect(levenshtein('', 'abc')).toBe(3)
  })
})

describe('checkMeaning', () => {
  const meanings = ['eat', 'food', 'meal']

  it('accepts an exact normalized match', () => {
    expect(checkMeaning('Eat', meanings)).toBe(true)
    expect(checkMeaning('  food ', meanings)).toBe(true)
  })

  it('rejects when no candidate is close enough', () => {
    expect(checkMeaning('drink', meanings)).toBe(false)
  })

  it('accepts within the length-scaled distance budget', () => {
    // "meal" len 4 → allowedDistance 1; "meel" is distance 1.
    expect(checkMeaning('meel', meanings)).toBe(true)
  })

  it('rejects beyond the distance budget', () => {
    // "eat" len 3 → allowedDistance 0; "eet" is distance 1 → reject.
    expect(checkMeaning('eet', ['eat'])).toBe(false)
  })

  it('accepts user synonyms', () => {
    expect(checkMeaning('cuisine', meanings, ['cuisine'])).toBe(true)
  })

  it('accepts an exact multi-word KANJIDIC2 phrase', () => {
    expect(checkMeaning('to eat', ['to eat', 'food'])).toBe(true)
  })

  it('applies the distance budget to long multi-word phrases', () => {
    // "to journey" len 10 → allowedDistance 2; one typo within budget.
    expect(checkMeaning('to journy', ['to journey'])).toBe(true)
  })

  it('rejects empty answers', () => {
    expect(checkMeaning('', meanings)).toBe(false)
    expect(checkMeaning('   ', meanings)).toBe(false)
  })
})

describe('checkReading', () => {
  it('matches exact kana after trim', () => {
    expect(checkReading('たべる', ['たべる'])).toBe(true)
    expect(checkReading('  たべる  ', ['たべる'])).toBe(true)
  })

  it('matches any of several acceptable readings', () => {
    expect(checkReading('みず', ['すい', 'みず'])).toBe(true)
  })

  it('rejects a wrong reading', () => {
    expect(checkReading('のむ', ['たべる'])).toBe(false)
  })

  it('rejects empty answers', () => {
    expect(checkReading('', ['たべる'])).toBe(false)
  })

  it('normalizeReading strips whitespace', () => {
    expect(normalizeReading('  た べる ')).toBe('たべる')
  })
})
