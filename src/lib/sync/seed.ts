/**
 * Offline fixture seed (task M1-04). Reproduces the same DB state a live sync
 * would, but from `fixtures/` with zero network access. Shares the derive +
 * persist core with live sync. Logs a SyncRun with `trigger: 'seed'`.
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload } from 'payload'
import config from '@/payload.config'

import { getKanjidic } from '@/lib/datasets/kanjidic'
import { getJmdictFurigana } from '@/lib/datasets/furigana'
import { derive } from './derive'
import { normalizeFixtureRow, type FixtureVocabReview, type NormalizedVocab } from './normalize'
import { persist, type PersistCounts } from './persist'

interface FixtureKanjiCard {
  kanji: string
  known: boolean
}

const FIXTURE_DIR = path.resolve(process.cwd(), 'fixtures')

export interface SeedResult {
  counts: PersistCounts
  syncRunId: string
}

/** Read + parse a fixture JSON file. */
async function readFixture<T>(name: string): Promise<T> {
  const raw = await readFile(path.join(FIXTURE_DIR, name), 'utf8')
  return JSON.parse(raw) as T
}

/** Build the known-kanji set from the fixture's `known` flags (no user_furigana fixture). */
export function knownCharsFromFixture(cards: FixtureKanjiCard[]): Set<string> {
  const set = new Set<string>()
  for (const c of cards) if (c.known) set.add(c.kanji)
  return set
}

/** Run the offline fixture seed against the configured DB. Idempotent. */
export async function seedFromFixtures(): Promise<SeedResult> {
  const payload = await getPayload({ config: await config })

  const startedAt = new Date()
  const run = await payload.create({
    collection: 'syncRuns',
    data: { startedAt: startedAt.toISOString(), status: 'running', trigger: 'seed' },
    depth: 0,
  })

  try {
    const reviews = await readFixture<FixtureVocabReview[]>('vocab_reviews.json')
    const cards = await readFixture<FixtureKanjiCard[]>('kanji_cards.json')

    const vocab: NormalizedVocab[] = reviews.map(normalizeFixtureRow)
    const knownChars = knownCharsFromFixture(cards)

    const [kanjidic, furigana] = await Promise.all([getKanjidic(), getJmdictFurigana()])
    const graph = derive(vocab, kanjidic, furigana, knownChars)

    const counts = await persist(payload, vocab, graph, startedAt)

    await payload.update({
      collection: 'syncRuns',
      id: run.id,
      data: {
        finishedAt: new Date().toISOString(),
        status: 'success',
        counts: counts as unknown as Record<string, number>,
      },
      depth: 0,
    })

    return { counts, syncRunId: run.id }
  } catch (err) {
    await payload.update({
      collection: 'syncRuns',
      id: run.id,
      data: {
        finishedAt: new Date().toISOString(),
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      },
      depth: 0,
    })
    throw err
  }
}
