import { getPayload } from 'payload'

import config from '@/payload.config'
import { ButtonLink, Card } from './_ui/primitives'
import { getCalibrationQueue, getLessonBatch, getReviewQueue } from './study/actions'

export const metadata = { title: 'Ashiba' }
export const dynamic = 'force-dynamic'

type Activity = {
  href: string
  label: string
  glyph: string
  accent: string
  count: number
  unit: string
  cta: string
  empty: string
}

function timeAgo(date: Date): string {
  const s = Math.floor((Date.now() - date.getTime()) / 1000)
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
  const d = Math.floor(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

async function latestSync(): Promise<{ when: Date; status: string } | null> {
  const payload = await getPayload({ config })
  // The (frontend) layout already gates auth; this is a simple read of the
  // latest run for the "last synced" line.
  const { docs } = await payload.find({
    collection: 'syncRuns',
    sort: '-startedAt',
    limit: 1,
    depth: 0,
  })
  const doc = docs[0]
  if (!doc) return null
  const ts = doc.finishedAt ?? doc.startedAt
  if (!ts) return null
  return { when: new Date(ts), status: String(doc.status ?? '') }
}

function ActivityCard({ a }: { a: Activity }) {
  const empty = a.count === 0
  return (
    <ButtonLink
      href={a.href}
      variant="ghost"
      className="group !h-auto !justify-start !p-0 !rounded-2xl border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-2)]"
    >
      <div className="flex w-full items-center gap-5 p-6">
        <span
          className="font-kanji grid h-16 w-16 shrink-0 place-items-center rounded-xl text-4xl leading-none"
          style={{ color: a.accent, background: `color-mix(in oklab, ${a.accent} 12%, transparent)` }}
          aria-hidden
        >
          {a.glyph}
        </span>
        <div className="flex flex-col text-left">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">
            {a.label}
          </span>
          {empty ? (
            <span className="mt-0.5 text-base font-medium text-[var(--color-muted)]">
              {a.empty}
            </span>
          ) : (
            <span className="mt-0.5 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tabular-nums text-[var(--color-fg)]">
                {a.count}
              </span>
              <span className="text-sm text-[var(--color-muted)]">{a.unit}</span>
            </span>
          )}
        </div>
        <span className="ml-auto self-center text-sm text-[var(--color-faint)] transition-transform group-hover:translate-x-0.5">
          {empty ? '' : `${a.cta} →`}
        </span>
      </div>
    </ButtonLink>
  )
}

export default async function HomePage() {
  const [reviews, calibration, lessons, sync] = await Promise.all([
    getReviewQueue(),
    getCalibrationQueue(),
    getLessonBatch(),
    latestSync(),
  ])

  const activities: Activity[] = [
    {
      href: '/reviews',
      label: 'Reviews due',
      glyph: '復',
      accent: 'var(--color-reading)',
      count: reviews.length,
      unit: reviews.length === 1 ? 'card' : 'cards',
      cta: 'Start reviews',
      empty: 'All caught up',
    },
    {
      href: '/placement',
      label: 'Placement remaining',
      glyph: '測',
      accent: 'var(--color-meaning)',
      count: calibration.length,
      unit: 'to verify',
      cta: 'Verify kanji',
      empty: 'Placement done',
    },
    {
      href: '/lessons',
      label: 'Lessons available',
      glyph: '新',
      accent: 'var(--color-srs-master)',
      count: lessons.length,
      unit: 'new kanji',
      cta: 'Learn new',
      empty: 'None right now',
    },
  ]

  return (
    <div>
      <header className="mb-10">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[var(--color-faint)]">
          足場 · Ashiba
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Today</h1>
      </header>

      <div className="flex flex-col gap-3">
        {activities.map((a) => (
          <ActivityCard key={a.href} a={a} />
        ))}
      </div>

      {reviews.length === 0 && calibration.length === 0 && lessons.length === 0 && (
        <Card className="mt-6 p-6 text-center text-[var(--color-muted)]">
          Nothing queued right now. Your kanji are resting — enjoy the break.
        </Card>
      )}

      <p className="mt-8 text-xs text-[var(--color-faint)]">
        {sync ? (
          <>
            Last synced {timeAgo(sync.when)}
            {sync.status && sync.status !== 'success' ? ` · ${sync.status}` : ''}
          </>
        ) : (
          'No sync runs recorded yet.'
        )}
      </p>
    </div>
  )
}
