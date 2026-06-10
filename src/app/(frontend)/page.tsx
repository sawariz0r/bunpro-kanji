import { getPayload } from 'payload'

import config from '@/payload.config'
import {
  getRecentlyBurned,
  getReviewForecast,
  getStageDistribution,
  getSyncStatus,
  timeAgo,
} from '@/lib/dashboard'
import { DashboardForecast } from './_ui/DashboardForecast'
import { DashboardRecentBurns } from './_ui/DashboardRecentBurns'
import { DashboardStageChart } from './_ui/DashboardStageChart'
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
  const payload = await getPayload({ config })
  // The (frontend) layout already gates auth; these are simple read-model queries.
  const [reviews, calibration, lessons, forecast, distribution, burned, sync] = await Promise.all([
    getReviewQueue(),
    getCalibrationQueue(),
    getLessonBatch(),
    getReviewForecast(payload),
    getStageDistribution(payload),
    getRecentlyBurned(payload),
    getSyncStatus(payload),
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

      <div className="mt-10 flex flex-col gap-3">
        <DashboardForecast days={forecast} />
        <DashboardStageChart buckets={distribution} />
        <DashboardRecentBurns burned={burned} />
      </div>

      <p className="mt-8 text-xs text-[var(--color-faint)]">
        {sync ? (
          sync.lastStatus === 'success' ? (
            <>Last synced {sync.lastAt ? timeAgo(sync.lastAt) : 'recently'}</>
          ) : (
            <>
              {sync.lastSuccessAt
                ? `Last synced ${timeAgo(sync.lastSuccessAt)}`
                : 'No successful sync yet'}
              {sync.lastStatus === 'error'
                ? ' · latest sync failed — studying from local data'
                : sync.lastStatus
                  ? ` · sync ${sync.lastStatus}`
                  : ''}
            </>
          )
        ) : (
          'No sync runs recorded yet.'
        )}
      </p>
    </div>
  )
}
