import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload, type Payload } from 'payload'
import type { ReactNode } from 'react'

import config from '@/payload.config'
import type { Anchor, Kanji, KanjiCard, ReviewLog, Vocab } from '@/payload-types'
import { buildReveal } from '@/lib/study/reveal'
import { srsGroupLabel, srsGroupOrdinal } from '@/lib/study/labels'
import type { AnchorView } from '@/lib/study/types'
import { Card, cn } from '../../_ui/primitives'
import { AnchorList } from '../../_ui/RevealPanel'
import { StageBadge, stageName } from '../../_ui/StageBadge'

export const dynamic = 'force-dynamic'

function decodeChar(raw: string): string | null {
  try {
    const char = decodeURIComponent(raw)
    return Array.from(char).length === 1 ? char : null
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: { params: Promise<{ char: string }> }) {
  const { char } = await params
  return { title: `${decodeChar(char) ?? 'Kanji'} · Ashiba` }
}

/* ----------------------------------------------------------- helpers */

function spanText(ms: number): string {
  const m = Math.round(ms / 60_000)
  if (m < 1) return 'moments'
  if (m < 60) return `${m} min`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} hour${h === 1 ? '' : 's'}`
  const d = Math.round(h / 24)
  return `${d} day${d === 1 ? '' : 's'}`
}

function relTime(iso: string | null | undefined): string | null {
  if (!iso) return null
  const diff = new Date(iso).getTime() - Date.now()
  return diff >= 0 ? `in ${spanText(diff)}` : `${spanText(-diff)} ago`
}

function nextReviewText(card: KanjiCard | null, stage: number): string {
  if (stage >= 9) return 'Never — burned'
  if (!card?.nextReviewAt) return '—'
  const due = new Date(card.nextReviewAt).getTime() <= Date.now()
  return due ? 'Due now' : (relTime(card.nextReviewAt) ?? '—')
}

function pct(correct: number, incorrect: number): string | null {
  const total = correct + incorrect
  if (total === 0) return null
  return `${Math.round((correct / total) * 100)}%`
}

/** Fallback when the kanji has no card yet (buildReveal needs a card id). */
async function anchorsWithoutCard(payload: Payload, char: string): Promise<AnchorView[]> {
  const { docs } = await payload.find({
    collection: 'anchors',
    where: { kanjiChar: { equals: char } },
    depth: 1,
    limit: 0,
    pagination: false,
  })
  const anchors = (docs as Anchor[]).map((anchor) => {
    const vocab = typeof anchor.vocab === 'object' ? (anchor.vocab as Vocab) : null
    return {
      word: vocab?.word ?? '',
      wholeReading: vocab?.kana ?? null,
      readingInWord: anchor.readingInWord ?? null,
      meaning: vocab?.meaning ?? '',
      srsGroup: vocab?.srsGroup ?? '',
      srsLabel: srsGroupLabel(vocab?.srsGroup),
      accuracy: vocab?.accuracy ?? null,
    }
  })
  anchors.sort((a, b) => srsGroupOrdinal(b.srsGroup) - srsGroupOrdinal(a.srsGroup))
  return anchors
}

/* ------------------------------------------------------ UI fragments */

function ReadingRow({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div className="flex items-baseline gap-3">
      <span className="w-10 shrink-0 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--color-faint)]">
        {label}
      </span>
      <span className="font-kanji text-lg text-[var(--color-fg)]">{items.join('  ・  ')}</span>
    </div>
  )
}

function MetaChip({ children, hue }: { children: ReactNode; hue?: string }) {
  return (
    <span
      className="rounded-full border border-[var(--color-border-bright)] px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--color-muted)]"
      style={
        hue
          ? {
              color: hue,
              borderColor: `color-mix(in oklab, ${hue} 40%, transparent)`,
              background: `color-mix(in oklab, ${hue} 11%, transparent)`,
            }
          : undefined
      }
    >
      {children}
    </span>
  )
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--color-faint)]">
        {label}
      </span>
      <span className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-fg)]">
        {children}
      </span>
    </div>
  )
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-4 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-[var(--color-faint)]">
      {children}
    </h2>
  )
}

const TASK_HUES: Record<string, string> = {
  meaning: 'var(--color-meaning)',
  reading: 'var(--color-reading)',
  contrast: 'var(--color-accent)',
}

function HistoryRow({ log }: { log: ReviewLog }) {
  const hue = TASK_HUES[log.task ?? ''] ?? 'var(--color-faint)'
  const before = log.stageBefore ?? 0
  const after = log.stageAfter ?? 0
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 py-2.5">
      <span
        aria-label={log.correct ? 'correct' : 'incorrect'}
        className={cn(
          'grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs font-bold',
          log.correct
            ? 'bg-[var(--color-correct-soft)] text-[var(--color-correct)]'
            : 'bg-[var(--color-wrong-soft)] text-[var(--color-wrong)]',
        )}
      >
        {log.correct ? '✓' : '✕'}
      </span>
      <span
        className="rounded-md px-2 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide"
        style={{ color: hue, background: `color-mix(in oklab, ${hue} 12%, transparent)` }}
      >
        {log.task ?? '—'}
      </span>
      {log.anchorWord && (
        <span className="font-kanji text-sm text-[var(--color-muted)]">{log.anchorWord}</span>
      )}
      {log.answer && (
        <span className="max-w-48 truncate text-sm text-[var(--color-faint)]">
          &ldquo;{log.answer}&rdquo;
        </span>
      )}
      <span className="ml-auto flex items-center gap-3">
        {before !== after && (
          <span
            className="text-xs font-semibold tabular-nums"
            style={{ color: after >= before ? 'var(--color-correct)' : 'var(--color-wrong)' }}
            title={`${stageName(before)} → ${stageName(after)}`}
          >
            {before} → {after}
          </span>
        )}
        <span className="text-xs text-[var(--color-faint)]">{relTime(log.at) ?? ''}</span>
      </span>
    </li>
  )
}

/* ----------------------------------------------------------- the page */

export default async function KanjiDetailPage({
  params,
}: {
  params: Promise<{ char: string }>
}) {
  const { char: raw } = await params
  const char = decodeChar(raw)
  if (!char) notFound()

  const payload = await getPayload({ config })

  const [{ docs: kanjiDocs }, { docs: cardDocs }] = await Promise.all([
    payload.find({ collection: 'kanji', where: { char: { equals: char } }, limit: 1, depth: 0 }),
    payload.find({
      collection: 'kanjiCards',
      where: { kanjiChar: { equals: char } },
      limit: 1,
      depth: 0,
    }),
  ])
  const kanji = kanjiDocs[0] as Kanji | undefined
  if (!kanji) notFound()
  const card = (cardDocs[0] as KanjiCard | undefined) ?? null

  const [anchors, logs] = await Promise.all([
    card
      ? buildReveal(payload, card.id).then((r) => r.anchors)
      : anchorsWithoutCard(payload, char),
    payload.find({
      collection: 'reviewLogs',
      where: { kanjiChar: { equals: char } },
      sort: '-at',
      limit: 20,
      depth: 0,
    }).then((r) => r.docs as ReviewLog[]),
  ])

  const stage = card?.stage ?? 0
  const stats = card?.stats
  const accuracy = pct(stats?.correct ?? 0, stats?.incorrect ?? 0)
  const meaningAcc = pct(stats?.perTask?.meaning?.correct ?? 0, stats?.perTask?.meaning?.incorrect ?? 0)
  const readingAcc = pct(stats?.perTask?.reading?.correct ?? 0, stats?.perTask?.reading?.incorrect ?? 0)
  const nextReview = nextReviewText(card, stage)

  return (
    <div className="anim-rise">
      <Link
        href="/browse"
        className="text-sm text-[var(--color-muted)] transition-colors hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
      >
        ← Browse
      </Link>

      {/* Hero */}
      <div className="mt-6 flex flex-col gap-6 border-b border-[var(--color-border)] pb-8 sm:flex-row sm:items-start sm:gap-10">
        <span className="font-kanji select-none text-[clamp(5rem,18vw,8rem)] leading-none text-[var(--color-fg)]">
          {kanji.char}
        </span>
        <div className="flex flex-1 flex-col gap-4 sm:pt-2">
          <div>
            <span className="text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--color-meaning)]">
              Meaning
            </span>
            <h1 className="mt-1 text-2xl font-semibold leading-snug tracking-tight">
              {(kanji.meanings ?? []).join(', ') || '—'}
            </h1>
          </div>
          <div className="flex flex-col gap-2">
            <ReadingRow label="On" items={kanji.onyomi ?? []} />
            <ReadingRow label="Kun" items={kanji.kunyomi ?? []} />
          </div>
          <div className="flex flex-wrap gap-2">
            {kanji.jlpt != null && <MetaChip>JLPT {kanji.jlpt}</MetaChip>}
            {kanji.freqRank != null && <MetaChip>Freq #{kanji.freqRank}</MetaChip>}
            {kanji.strokeCount != null && <MetaChip>{kanji.strokeCount} strokes</MetaChip>}
            {kanji.bunproKnown && (
              <MetaChip hue="var(--color-srs-master)">Bunpro known</MetaChip>
            )}
          </div>
        </div>
      </div>

      {/* Card state */}
      <section className="mt-8">
        <SectionHeading>Card</SectionHeading>
        {card ? (
          <Card className="grid grid-cols-2 gap-x-6 gap-y-5 p-6 sm:grid-cols-3 lg:grid-cols-5">
            <Stat label="Stage">
              <StageBadge stage={stage} detail />
              <span className="text-xs tabular-nums text-[var(--color-faint)]">{stage} / 9</span>
            </Stat>
            <Stat label="Seeded at">
              <span className="text-[var(--color-muted)]">
                {stageName(card.seedStage ?? 0)}
              </span>
            </Stat>
            <Stat label="Calibrated">
              <span
                style={{
                  color: card.calibrated ? 'var(--color-correct)' : 'var(--color-faint)',
                }}
              >
                {card.calibrated ? 'Yes' : 'Not yet'}
              </span>
            </Stat>
            <Stat label="Next review">
              <span className="text-[var(--color-muted)]">{nextReview}</span>
            </Stat>
            <Stat label="Accuracy">
              {accuracy ? (
                <>
                  <span className="tabular-nums">{accuracy}</span>
                  <span className="text-xs text-[var(--color-faint)]">
                    {(stats?.correct ?? 0) + (stats?.incorrect ?? 0)} answers
                    {meaningAcc && ` · M ${meaningAcc}`}
                    {readingAcc && ` · R ${readingAcc}`}
                  </span>
                </>
              ) : (
                <span className="text-[var(--color-faint)]">No reviews yet</span>
              )}
            </Stat>
          </Card>
        ) : (
          <Card className="p-6 text-sm text-[var(--color-muted)]">
            No card for this kanji yet — it will appear after the next sync.
          </Card>
        )}
      </section>

      {/* Anchor words */}
      <section className="mt-10">
        <SectionHeading>
          Anchor words{anchors.length > 0 && ` · ${anchors.length}`}
        </SectionHeading>
        {anchors.length > 0 ? (
          <AnchorList anchors={anchors} target={kanji.char} />
        ) : (
          <p className="text-sm text-[var(--color-faint)]">
            No anchor words linked to this kanji yet.
          </p>
        )}
      </section>

      {/* Review history */}
      <section className="mt-10">
        <SectionHeading>Review history{logs.length > 0 && ' · last 20'}</SectionHeading>
        {logs.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {logs.map((log) => (
              <HistoryRow key={log.id} log={log} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--color-faint)]">
            No reviews yet — this kanji hasn&apos;t come up in a session.
          </p>
        )}
      </section>
    </div>
  )
}
