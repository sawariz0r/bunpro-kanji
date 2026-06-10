'use client'

import type { AnchorView } from '@/lib/study/types'
import { srsGroupOrdinal } from '@/lib/study/labels'
import { cn, KanjiInWord, SrsBadge } from './primitives'

export type RevealData = {
  kanji: string
  meanings: string[]
  onyomi: string[]
  kunyomi: string[]
  anchors: AnchorView[]
}

function ReadingRow({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div className="flex items-baseline gap-3">
      <span className="w-10 shrink-0 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--color-faint)]">
        {label}
      </span>
      <span className="font-kanji text-lg text-[var(--color-fg)]">
        {items.join('  ・  ')}
      </span>
    </div>
  )
}

/** The anchor-word list — shared by the reveal panel and the kanji detail page. */
export function AnchorList({
  anchors,
  target,
  className,
}: {
  anchors: AnchorView[]
  target: string
  className?: string
}) {
  return (
    <ul className={cn('flex flex-col gap-2', className)}>
      {anchors.map((a, i) => (
        <li
          key={a.word + i}
          className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 py-3 transition-colors hover:border-[var(--color-border-bright)]"
        >
          <KanjiInWord
            word={a.word}
            target={target}
            accent="var(--color-reading)"
            className="text-2xl leading-none"
          />
          {a.wholeReading && (
            <span className="font-kanji text-sm text-[var(--color-muted)]">{a.wholeReading}</span>
          )}
          <span className="text-sm text-[var(--color-fg)]">{a.meaning}</span>

          <span className="ml-auto flex items-center gap-2">
            {a.readingInWord && (
              <span
                className="rounded-md bg-[var(--color-reading-soft)] px-2 py-0.5 font-kanji text-xs text-[var(--color-reading)]"
                title="reading this kanji takes here"
              >
                {a.readingInWord}
              </span>
            )}
            <SrsBadge group={a.srsGroup} label={a.srsLabel} />
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * The reveal — the product's emotional payoff. Connects the kanji back to the
 * Bunpro words Oscar already owns. Anchors sorted by SRS group descending so
 * his strongest words lead.
 */
export function RevealPanel({ data, className }: { data: RevealData; className?: string }) {
  const anchors = [...data.anchors].sort(
    (a, b) => srsGroupOrdinal(b.srsGroup) - srsGroupOrdinal(a.srsGroup),
  )
  const known = anchors.filter((a) => srsGroupOrdinal(a.srsGroup) >= 3)

  return (
    <div className={cn('anim-rise', className)}>
      {/* Kanji + readings header */}
      <div className="flex flex-col gap-5 border-b border-[var(--color-border)] pb-6 sm:flex-row sm:items-center sm:gap-8">
        <div className="flex items-center gap-5">
          <span className="font-kanji text-[clamp(3.5rem,14vw,5rem)] leading-none text-[var(--color-fg)]">
            {data.kanji}
          </span>
          <div className="flex flex-col gap-1">
            <span className="text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--color-meaning)]">
              Meaning
            </span>
            <span className="text-lg font-medium leading-snug text-[var(--color-fg)]">
              {data.meanings.slice(0, 4).join(', ')}
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:ml-auto">
          <ReadingRow label="On" items={data.onyomi} />
          <ReadingRow label="Kun" items={data.kunyomi} />
        </div>
      </div>

      {/* Anchor words */}
      {anchors.length > 0 ? (
        <div className="pt-6">
          <p className="mb-4 text-sm text-[var(--color-muted)]">
            {known.length > 0 ? (
              <>
                Words you can now read more confidently
                <span className="text-[var(--color-faint)]"> — {known.length} you already own.</span>
              </>
            ) : (
              <>Words this kanji appears in.</>
            )}
          </p>

          <AnchorList anchors={anchors} target={data.kanji} />
        </div>
      ) : (
        <p className="pt-6 text-sm text-[var(--color-faint)]">
          No anchor words linked to this kanji yet.
        </p>
      )}
    </div>
  )
}
