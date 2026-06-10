/**
 * Reveal-panel payload builder (server-only; STUDY.md contract).
 *
 * Given a card id, returns the kanji's meanings/readings plus its anchors as
 * `AnchorView[]`, sorted by SRS group (desc) then accuracy (desc) so the most
 * familiar example words surface first.
 */

import type { Payload } from 'payload'

import type { Anchor, Kanji, KanjiCard, Vocab } from '@/payload-types'
import { getJmdictFurigana } from '@/lib/datasets/furigana'

import { srsGroupLabel, srsGroupOrdinal } from './labels'
import type { AnchorView, RevealPayload } from './types'

function asArray<T>(v: T[] | null | undefined): T[] {
  return Array.isArray(v) ? v : []
}

export async function buildReveal(payload: Payload, cardId: string): Promise<RevealPayload> {
  const card = (await payload.findByID({
    collection: 'kanjiCards',
    id: cardId,
    depth: 1,
  })) as KanjiCard | null
  if (!card) throw new Error(`buildReveal: card not found: ${cardId}`)

  const kanji = typeof card.kanji === 'object' ? (card.kanji as Kanji) : null
  if (!kanji) throw new Error(`buildReveal: kanji not populated on card ${cardId}`)

  const furigana = await getJmdictFurigana()

  const { docs } = await payload.find({
    collection: 'anchors',
    where: { kanjiChar: { equals: kanji.char } },
    depth: 1,
    limit: 0,
    pagination: false,
  })

  const anchors: AnchorView[] = (docs as Anchor[]).map((anchor) => {
    const vocab = typeof anchor.vocab === 'object' ? (anchor.vocab as Vocab) : null
    const word = vocab?.word ?? ''
    const wholeReading = furigana.lookup(word)?.reading ?? vocab?.kana ?? null
    return {
      word,
      wholeReading,
      readingInWord: anchor.readingInWord ?? null,
      meaning: vocab?.meaning ?? '',
      srsGroup: vocab?.srsGroup ?? '',
      srsLabel: srsGroupLabel(vocab?.srsGroup),
      accuracy: vocab?.accuracy ?? null,
    }
  })

  // Sort: srsGroup desc (master first), then accuracy desc (nulls last).
  anchors.sort((a, b) => {
    const grp = srsGroupOrdinal(b.srsGroup) - srsGroupOrdinal(a.srsGroup)
    if (grp !== 0) return grp
    return (b.accuracy ?? -1) - (a.accuracy ?? -1)
  })

  return {
    kanji: kanji.char,
    meanings: asArray(kanji.meanings),
    onyomi: asArray(kanji.onyomi),
    kunyomi: asArray(kanji.kunyomi),
    anchors,
  }
}
