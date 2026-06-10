'use client'

import { useRouter } from 'next/navigation'
import { useRef } from 'react'

import { cn } from '../_ui/primitives'
import { STAGE_BUCKETS } from '../_ui/StageBadge'

const FIELD =
  'h-10 rounded-lg border border-[var(--color-border-bright)] bg-[var(--color-surface)] px-3 ' +
  'text-sm text-[var(--color-fg)] transition-colors hover:border-[var(--color-faint)] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]'

export function BrowseFilters({
  q,
  stage,
  jlpt,
  sort,
}: {
  q: string
  stage: string
  jlpt: string
  sort: string
}) {
  const router = useRouter()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function apply(key: string, value: string) {
    const params = new URLSearchParams(window.location.search)
    if (value) params.set(key, value)
    else params.delete(key)
    params.delete('page')
    const qs = params.toString()
    router.replace(qs ? `/browse?${qs}` : '/browse', { scroll: false })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        defaultValue={q}
        placeholder="Search kanji or meaning…"
        aria-label="Search kanji or meaning"
        autoComplete="off"
        spellCheck={false}
        className={cn(FIELD, 'min-w-52 flex-1')}
        onChange={(e) => {
          const value = e.target.value
          if (timer.current) clearTimeout(timer.current)
          timer.current = setTimeout(() => apply('q', value.trim()), 300)
        }}
      />
      <select
        aria-label="Filter by stage"
        defaultValue={stage}
        className={FIELD}
        onChange={(e) => apply('stage', e.target.value)}
      >
        <option value="">All stages</option>
        {STAGE_BUCKETS.map((b) => (
          <option key={b.key} value={b.key}>
            {b.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Filter by JLPT level"
        defaultValue={jlpt}
        className={FIELD}
        onChange={(e) => apply('jlpt', e.target.value)}
      >
        <option value="">All JLPT</option>
        {[4, 3, 2, 1].map((n) => (
          <option key={n} value={n}>
            JLPT {n}
          </option>
        ))}
      </select>
      <select
        aria-label="Sort by"
        defaultValue={sort}
        className={FIELD}
        onChange={(e) => apply('sort', e.target.value)}
      >
        <option value="support">Most anchors</option>
        <option value="freq">Most frequent</option>
        <option value="stage">Highest stage</option>
      </select>
    </div>
  )
}
