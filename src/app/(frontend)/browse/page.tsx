import Link from 'next/link'
import { getPayload, type Where } from 'payload'

import config from '@/payload.config'
import { DATASETS } from '@/config'
import { ButtonLink, Card } from '../_ui/primitives'
import { STAGE_BUCKETS, StageBadge } from '../_ui/StageBadge'
import { BrowseFilters } from './BrowseFilters'

export const metadata = { title: 'Browse · Ashiba' }
export const dynamic = 'force-dynamic'

const PAGE_SIZE = 60
const SORTS = ['support', 'freq', 'stage'] as const
type Sort = (typeof SORTS)[number]

type Row = {
  char: string
  meaning: string
  support: number
  freqRank: number | null
  stage: number
}

type SearchParams = { q?: string; stage?: string; jlpt?: string; sort?: string; page?: string }

function pageHref(sp: { q: string; stage: string; jlpt: string; sort: Sort }, page: number): string {
  const params = new URLSearchParams()
  if (sp.q) params.set('q', sp.q)
  if (sp.stage) params.set('stage', sp.stage)
  if (sp.jlpt) params.set('jlpt', sp.jlpt)
  if (sp.sort !== 'support') params.set('sort', sp.sort)
  if (page > 1) params.set('page', String(page))
  const qs = params.toString()
  return qs ? `/browse?${qs}` : '/browse'
}

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const sp = await searchParams
  const q = (sp.q ?? '').trim()
  const stage = STAGE_BUCKETS.some((b) => b.key === sp.stage) ? (sp.stage as string) : ''
  const jlpt = ['1', '2', '3', '4'].includes(sp.jlpt ?? '') ? (sp.jlpt as string) : ''
  const sort: Sort = SORTS.includes(sp.sort as Sort) ? (sp.sort as Sort) : 'support'
  const requestedPage = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1)

  const payload = await getPayload({ config })

  const and: Where[] = []
  if (q) {
    const kanjiChars = Array.from(q).filter((c) => DATASETS.kanjiRegex.test(c))
    const or: Where[] = [{ meanings: { contains: q } }]
    if (kanjiChars.length) or.push({ char: { in: kanjiChars } })
    and.push({ or })
  }
  if (jlpt) and.push({ jlpt: { equals: Number(jlpt) } })

  const [{ docs: kanjiDocs }, { docs: cardDocs }] = await Promise.all([
    payload.find({
      collection: 'kanji',
      where: and.length ? { and } : {},
      depth: 0,
      limit: 0,
      pagination: false,
      select: { char: true, meanings: true, freqRank: true, support: true },
    }),
    payload.find({
      collection: 'kanjiCards',
      depth: 0,
      limit: 0,
      pagination: false,
      select: { kanjiChar: true, stage: true },
    }),
  ])

  const stageByChar = new Map<string, number>()
  for (const c of cardDocs) stageByChar.set(c.kanjiChar ?? '', c.stage ?? 0)

  let rows: Row[] = kanjiDocs.map((k) => ({
    char: k.char,
    meaning: k.meanings?.[0] ?? '',
    support: k.support ?? 0,
    freqRank: k.freqRank ?? null,
    stage: stageByChar.get(k.char) ?? 0,
  }))

  if (stage) {
    const bucket = STAGE_BUCKETS.find((b) => b.key === stage)!
    rows = rows.filter((r) => bucket.stages.includes(r.stage))
  }

  rows.sort((a, b) => {
    if (sort === 'freq') return (a.freqRank ?? Infinity) - (b.freqRank ?? Infinity)
    if (sort === 'stage') return b.stage - a.stage || b.support - a.support
    return b.support - a.support || (a.freqRank ?? Infinity) - (b.freqRank ?? Infinity)
  })

  const total = rows.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)
  const slice = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const to = (page - 1) * PAGE_SIZE + slice.length

  return (
    <div>
      <header className="mb-6">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[var(--color-faint)]">
          索 · Deck
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Browse</h1>
      </header>

      <BrowseFilters q={q} stage={stage} jlpt={jlpt} sort={sort} />

      <p className="mt-4 text-xs text-[var(--color-faint)]">
        {total === 0 ? 'No kanji match' : `${total} kanji · showing ${from}–${to}`}
      </p>

      {slice.length === 0 ? (
        <Card className="mt-4 p-10 text-center text-[var(--color-muted)]">
          No kanji match these filters.{' '}
          <Link href="/browse" className="text-[var(--color-accent)] hover:underline">
            Clear filters
          </Link>
        </Card>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {slice.map((r) => (
            <li key={r.char}>
              <Link
                href={`/kanji/${encodeURIComponent(r.char)}`}
                className="group flex h-full flex-col gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition-colors hover:border-[var(--color-border-bright)] hover:bg-[var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
              >
                <span className="font-kanji select-none text-5xl leading-none text-[var(--color-fg)]">
                  {r.char}
                </span>
                <span className="min-h-5 truncate text-sm text-[var(--color-muted)]">
                  {r.meaning}
                </span>
                <span className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <StageBadge stage={r.stage} />
                  <span className="text-xs tabular-nums text-[var(--color-faint)]">
                    {r.support} {r.support === 1 ? 'word' : 'words'}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex items-center justify-between">
          {page > 1 ? (
            <ButtonLink href={pageHref({ q, stage, jlpt, sort }, page - 1)}>← Prev</ButtonLink>
          ) : (
            <span />
          )}
          <span className="text-sm text-[var(--color-muted)]">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <ButtonLink href={pageHref({ q, stage, jlpt, sort }, page + 1)}>Next →</ButtonLink>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  )
}
