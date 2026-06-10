/**
 * Pure, client-importable answer-checking (STUDY.md contract).
 *
 * IMPORTANT: this module is imported by the client for instant feedback, so it
 * MUST stay dependency-light and side-effect free — NO `payload`, NO `fs`, NO
 * datasets I/O, NO wanakana. The client converts romaji→kana with wanakana
 * before calling `checkReading`; here we only trim/normalize and compare.
 *
 * All tuning comes from `@/config` (`MEANING_MATCH`). No magic numbers.
 */

import { MEANING_MATCH } from '@/config'

/**
 * Normalize an English meaning for comparison: lowercase, trim, collapse
 * internal whitespace, and strip everything that isn't a letter or space
 * (punctuation, digits, hyphens, etc.).
 */
export function normalizeMeaning(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKC')
    // keep ASCII + Unicode letters and spaces; drop everything else.
    .replace(/[^\p{L} ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Normalize a kana reading: trim and collapse internal whitespace only. */
export function normalizeReading(s: string): string {
  return s.replace(/\s+/g, '').trim()
}

/**
 * Standard Levenshtein edit distance via dynamic programming.
 * O(a.length * b.length) time, O(min) space.
 */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length

  // Ensure `a` is the shorter string to keep the row small.
  if (a.length > b.length) [a, b] = [b, a]

  const prev = new Array<number>(a.length + 1)
  const curr = new Array<number>(a.length + 1)
  for (let i = 0; i <= a.length; i++) prev[i] = i

  for (let j = 1; j <= b.length; j++) {
    curr[0] = j
    const bj = b.charCodeAt(j - 1)
    for (let i = 1; i <= a.length; i++) {
      const cost = a.charCodeAt(i - 1) === bj ? 0 : 1
      curr[i] = Math.min(
        prev[i] + 1, // deletion
        curr[i - 1] + 1, // insertion
        prev[i - 1] + cost, // substitution
      )
    }
    for (let i = 0; i <= a.length; i++) prev[i] = curr[i]
  }
  return prev[a.length]
}

/**
 * Fuzzy meaning check. Returns true when the normalized answer is within
 * `MEANING_MATCH.allowedDistance(answer.length)` Levenshtein distance of ANY
 * normalized acceptable meaning or synonym.
 *
 * KANJIDIC2 meanings can be multi-word phrases (e.g. "to eat"); an exact
 * normalized match of the whole phrase always counts, and matching a single
 * acceptable entry is enough.
 */
export function checkMeaning(
  answer: string,
  meanings: string[],
  synonyms: string[] = [],
): boolean {
  const normAnswer = normalizeMeaning(answer)
  if (normAnswer.length === 0) return false

  // Distance budget scales with the RAW answer length (WK-style typo slack).
  const allowed = MEANING_MATCH.allowedDistance(answer.trim().length)

  const candidates = [...meanings, ...synonyms]
  for (const candidate of candidates) {
    const normCandidate = normalizeMeaning(candidate)
    if (normCandidate.length === 0) continue
    if (normCandidate === normAnswer) return true
    if (levenshtein(normAnswer, normCandidate) <= allowed) return true
  }
  return false
}

/**
 * Exact reading check. The answer is expected to already be kana (the client
 * runs wanakana romaji→kana first); we only trim and compare against each
 * acceptable whole-word reading.
 */
export function checkReading(answer: string, acceptableReadings: string[]): boolean {
  const normAnswer = normalizeReading(answer)
  if (normAnswer.length === 0) return false
  for (const reading of acceptableReadings) {
    if (normalizeReading(reading) === normAnswer) return true
  }
  return false
}
