/**
 * Live sync orchestrator (SPEC §4 flow A, task M1-04). Pulls all 5 SRS levels ×
 * Vocab from Bunpro, joins (string/int cast), normalizes, derives the kanji
 * graph, and persists — idempotently. Read-only against Bunpro; honors the
 * client's own throttle (no parallel bursts here).
 *
 * Furigana resolution is two-pass:
 *   1. JmdictFurigana by surface text (cheap, offline).
 *   2. For the handful of words that miss, lazily fetch `vocabDetail(slug)` to
 *      get `kana`, then re-resolve with the exact reading. Detail responses are
 *      cached permanently by the client; we only fetch the actual misses
 *      (deduped), never bulk-fetch.
 *
 * Fail soft: on any Bunpro error the SyncRun is marked `error` and a SyncError
 * is thrown, but the existing DB is left untouched.
 */

import { getPayload } from 'payload'
import config from '@/payload.config'

import { BUNPRO } from '@/config'
import { getBunproClient, BunproApiError } from '@/lib/bunpro'
import { getKanjidic } from '@/lib/datasets/kanjidic'
import { getJmdictFurigana, type FuriganaIndex } from '@/lib/datasets/furigana'
import { derive, extractKanji } from './derive'
import { SyncError } from './errors'
import { joinSrsPage } from './join'
import { normalizeLiveRow, type NormalizedVocab } from './normalize'
import { persist, type PersistCounts } from './persist'

export type SyncTrigger = 'cron' | 'manual'

export interface SyncResult {
  counts: PersistCounts & { patched: number; knownChars: number }
  syncRunId: string
}

/**
 * Identify words whose target kanji didn't resolve via JmdictFurigana on the
 * surface text alone, so we can lazily patch them with `kana` from vocabDetail.
 */
function findFuriganaMisses(vocab: NormalizedVocab[], furigana: FuriganaIndex): NormalizedVocab[] {
  const misses: NormalizedVocab[] = []
  for (const v of vocab) {
    const chars = extractKanji(v.word)
    if (chars.length === 0) continue
    const anyMiss = chars.some((ch) => furigana.readingForKanjiInWord(v.word, ch, v.kana) === null)
    if (anyMiss) misses.push(v)
  }
  return misses
}

/** Run a full live sync. Idempotent. Fail soft on Bunpro errors. */
export async function runSync(trigger: SyncTrigger = 'manual'): Promise<SyncResult> {
  const payload = await getPayload({ config: await config })
  const client = getBunproClient()

  const startedAt = new Date()
  const run = await payload.create({
    collection: 'syncRuns',
    data: { startedAt: startedAt.toISOString(), status: 'running', trigger },
    depth: 0,
  })

  try {
    // 1. Pull all levels × pages, join + normalize. Dedupe by reviewable id
    //    (a word can only live in one level, but be defensive).
    const byReviewable = new Map<number, NormalizedVocab>()
    for (const level of BUNPRO.levels) {
      for await (const page of client.iterateSrsLevel(level)) {
        const rows = joinSrsPage(page.reviews.data, page.reviews.included)
        for (const row of rows) {
          byReviewable.set(row.reviewableId, normalizeLiveRow(row, level))
        }
      }
    }
    const vocab = [...byReviewable.values()]

    // 2. Known-kanji signal from user_furigana.
    const userFurigana = await client.userFurigana()
    const knownChars = new Set(Object.keys(userFurigana))

    // 3. Load datasets, then lazily patch furigana misses via vocabDetail.
    const [kanjidic, furigana] = await Promise.all([getKanjidic(), getJmdictFurigana()])

    const misses = findFuriganaMisses(vocab, furigana)
    let patched = 0
    for (const v of misses) {
      const slugOrId = v.slug || v.bunproReviewableId
      try {
        const detail = await client.vocabDetail(slugOrId)
        if (detail.kana) {
          v.kana = detail.kana
          patched += 1
        }
      } catch {
        // Leave the miss unresolved (readingInWord stays null). Don't fail the run.
      }
    }

    // 4. Derive + persist.
    const graph = derive(vocab, kanjidic, furigana, knownChars)
    const counts = await persist(payload, vocab, graph, startedAt)

    const fullCounts = { ...counts, patched, knownChars: knownChars.size }
    await payload.update({
      collection: 'syncRuns',
      id: run.id,
      data: {
        finishedAt: new Date().toISOString(),
        status: 'success',
        counts: fullCounts as unknown as Record<string, number>,
      },
      depth: 0,
    })

    return { counts: fullCounts, syncRunId: run.id }
  } catch (err) {
    const message =
      err instanceof BunproApiError
        ? `Bunpro sync failed: ${err.message}`
        : err instanceof Error
          ? err.message
          : String(err)
    await payload.update({
      collection: 'syncRuns',
      id: run.id,
      data: { finishedAt: new Date().toISOString(), status: 'error', error: message },
      depth: 0,
    })
    throw new SyncError(message, err)
  }
}
