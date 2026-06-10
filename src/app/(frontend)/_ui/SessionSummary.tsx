'use client'

import type { SessionSummary, StudyMode } from '@/lib/study/types'

import { ButtonLink, Card, cn } from './primitives'

function Stat({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone?: 'correct' | 'wrong'
}) {
  return (
    <div className="flex flex-col gap-1">
      <span
        className={cn(
          'text-4xl font-semibold tabular-nums',
          tone === 'correct' && 'text-[var(--color-correct)]',
          tone === 'wrong' && 'text-[var(--color-wrong)]',
        )}
      >
        {value}
      </span>
      <span className="text-xs uppercase tracking-wider text-[var(--color-faint)]">{label}</span>
    </div>
  )
}

export function SessionSummaryView({
  summary,
  mode,
}: {
  summary: SessionSummary
  mode: StudyMode
}) {
  const accuracy =
    summary.total === 0 ? 0 : Math.round((summary.correct / summary.total) * 100)
  const title =
    mode === 'calibration' ? 'Placement complete' : mode === 'lesson' ? 'Lesson complete' : 'Session complete'

  return (
    <div className="anim-rise mx-auto max-w-2xl">
      <header className="mb-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-[var(--color-muted)]">
          {accuracy}% accuracy across {summary.total} {summary.total === 1 ? 'card' : 'cards'}.
        </p>
      </header>

      <Card className="mb-6 p-6">
        <div className="grid grid-cols-3 gap-4 text-center">
          <Stat label="Cards" value={summary.total} />
          <Stat label="Correct" value={summary.correct} tone="correct" />
          <Stat label="Missed" value={summary.incorrect} tone="wrong" />
        </div>
      </Card>

      {summary.changes.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-faint)]">
            Stage changes
          </h2>
          <ul className="flex flex-col gap-2">
            {summary.changes.map((c, i) => {
              const up = c.stageAfter > c.stageBefore
              const down = c.stageAfter < c.stageBefore
              return (
                <li
                  key={c.kanji + i}
                  className="flex items-center gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3"
                >
                  <span className="font-kanji text-2xl leading-none">{c.kanji}</span>
                  <span className="text-sm text-[var(--color-fg)]">{c.label}</span>
                  <span className="ml-auto flex items-center gap-2 text-sm tabular-nums">
                    <span className="text-[var(--color-faint)]">{c.stageBefore}</span>
                    <span
                      className={cn(
                        up && 'text-[var(--color-correct)]',
                        down && 'text-[var(--color-wrong)]',
                        !up && !down && 'text-[var(--color-faint)]',
                      )}
                    >
                      →
                    </span>
                    <span
                      className={cn(
                        'font-semibold',
                        up && 'text-[var(--color-correct)]',
                        down && 'text-[var(--color-wrong)]',
                      )}
                    >
                      {c.stageAfter}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {summary.misses.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-faint)]">
            Review these
          </h2>
          <ul className="flex flex-wrap gap-2">
            {summary.misses.map((m, i) => (
              <li
                key={m.kanji + i}
                className="flex items-center gap-2 rounded-lg border border-[var(--color-wrong)]/40 bg-[var(--color-wrong-soft)] px-3 py-2"
                style={{ borderColor: 'color-mix(in oklab, var(--color-wrong) 40%, transparent)' }}
              >
                <span className="font-kanji text-xl leading-none">{m.kanji}</span>
                <span className="text-xs text-[var(--color-muted)]">{m.tasks.join(' · ')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex justify-center">
        <ButtonLink href="/" variant="primary" size="lg">
          Back to dashboard
        </ButtonLink>
      </div>
    </div>
  )
}
