/**
 * Dashboard read-model queries (server-only).
 *
 * Cheap aggregates for the home page: review forecast, stage distribution,
 * recently burned, sync status. Count queries + a single projected find — never
 * fetch the full card set.
 */

import type { Payload, Where } from 'payload'

const DAY_MS = 86_400_000
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

function startOfUtcDay(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

export function timeAgo(date: Date): string {
  const s = Math.floor((Date.now() - date.getTime()) / 1000)
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
  const d = Math.floor(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

// ---------------------------------------------------------------- forecast

export interface ForecastDay {
  label: string
  count: number
}

/**
 * Upcoming (not-yet-due) reviews over the next 7 UTC days, bucketed by day.
 * Due cards (`nextReviewAt <= now`) are excluded — they're in the due count.
 * Burned cards never match (stage ≤ 8 guard; their nextReviewAt is null).
 */
export async function getReviewForecast(
  payload: Payload,
  now: Date = new Date(),
): Promise<ForecastDay[]> {
  const todayStart = startOfUtcDay(now)
  const windowEnd = new Date(todayStart + 7 * DAY_MS)

  const { docs } = await payload.find({
    collection: 'kanjiCards',
    where: {
      and: [
        { nextReviewAt: { greater_than: now.toISOString() } },
        { nextReviewAt: { less_than: windowEnd.toISOString() } },
        { stage: { less_than_equal: 8 } },
      ],
    },
    select: { nextReviewAt: true },
    depth: 0,
    limit: 0,
    pagination: false,
  })

  const counts = new Array<number>(7).fill(0)
  for (const doc of docs) {
    if (!doc.nextReviewAt) continue
    const due = new Date(doc.nextReviewAt)
    const idx = Math.floor((startOfUtcDay(due) - todayStart) / DAY_MS)
    if (idx >= 0 && idx < 7) counts[idx] += 1
  }

  return counts.map((count, i) => {
    const day = new Date(todayStart + i * DAY_MS)
    const label = i === 0 ? 'Today' : i === 1 ? 'Tmrw' : WEEKDAYS[day.getUTCDay()]
    return { label, count }
  })
}

// ------------------------------------------------------------ distribution

export interface StageBucket {
  key: string
  label: string
  count: number
  hue: string
}

const STAGE_BUCKETS: Array<{ key: string; label: string; hue: string; where: Where }> = [
  {
    key: 'apprentice',
    label: 'Apprentice',
    hue: 'var(--color-meaning)',
    where: { and: [{ stage: { greater_than_equal: 1 } }, { stage: { less_than_equal: 4 } }] },
  },
  {
    key: 'guru',
    label: 'Guru',
    hue: 'var(--color-srs-expert)',
    where: { and: [{ stage: { greater_than_equal: 5 } }, { stage: { less_than_equal: 6 } }] },
  },
  {
    key: 'master',
    label: 'Master',
    hue: 'var(--color-srs-adept)',
    where: { stage: { equals: 7 } },
  },
  {
    key: 'enlightened',
    label: 'Enlightened',
    hue: 'var(--color-srs-seasoned)',
    where: { stage: { equals: 8 } },
  },
  {
    key: 'burned',
    label: 'Burned',
    hue: 'var(--color-srs-master)',
    where: { stage: { equals: 9 } },
  },
]

/**
 * Card counts in WaniKani-familiar buckets. "Unlearned" is everything at
 * stage 0 (uncalibrated seeds included), derived as total − learned buckets so
 * null-stage docs can't fall through the cracks.
 */
export async function getStageDistribution(payload: Payload): Promise<StageBucket[]> {
  const [total, ...buckets] = await Promise.all([
    payload.count({ collection: 'kanjiCards' }),
    ...STAGE_BUCKETS.map((b) => payload.count({ collection: 'kanjiCards', where: b.where })),
  ])

  const learned = buckets.reduce((sum, b) => sum + b.totalDocs, 0)
  const unlearned: StageBucket = {
    key: 'unlearned',
    label: 'Unlearned',
    count: Math.max(0, total.totalDocs - learned),
    hue: 'var(--color-srs-beginner)',
  }

  return [
    unlearned,
    ...STAGE_BUCKETS.map((b, i) => ({
      key: b.key,
      label: b.label,
      count: buckets[i].totalDocs,
      hue: b.hue,
    })),
  ]
}

// ----------------------------------------------------------------- burned

export interface BurnedCard {
  kanjiChar: string
  burnedAt: Date | null
}

/** Most recent burns: reviewLogs that landed a card on stage 9, newest first. */
export async function getRecentlyBurned(
  payload: Payload,
  limit: number = 8,
): Promise<BurnedCard[]> {
  const { docs } = await payload.find({
    collection: 'reviewLogs',
    where: { stageAfter: { equals: 9 } },
    sort: '-at',
    select: { kanjiChar: true, at: true },
    depth: 0,
    limit: limit * 2,
  })

  const seen = new Set<string>()
  const out: BurnedCard[] = []
  for (const doc of docs) {
    const char = doc.kanjiChar ?? ''
    if (!char || seen.has(char)) continue
    seen.add(char)
    out.push({ kanjiChar: char, burnedAt: doc.at ? new Date(doc.at) : null })
    if (out.length >= limit) break
  }
  return out
}

// ------------------------------------------------------------------- sync

export interface SyncStatus {
  lastAt: Date | null
  lastStatus: string
  lastSuccessAt: Date | null
}

/** Latest run + latest successful run (for fail-soft messaging when they differ). */
export async function getSyncStatus(payload: Payload): Promise<SyncStatus | null> {
  const { docs } = await payload.find({
    collection: 'syncRuns',
    sort: '-startedAt',
    select: { startedAt: true, finishedAt: true, status: true },
    depth: 0,
    limit: 1,
  })
  const latest = docs[0]
  if (!latest) return null

  const lastAt = latest.finishedAt ?? latest.startedAt
  const lastStatus = String(latest.status ?? '')

  let lastSuccessAt: Date | null = null
  if (lastStatus === 'success') {
    lastSuccessAt = lastAt ? new Date(lastAt) : null
  } else {
    const success = await payload.find({
      collection: 'syncRuns',
      where: { status: { equals: 'success' } },
      sort: '-startedAt',
      select: { startedAt: true, finishedAt: true },
      depth: 0,
      limit: 1,
    })
    const doc = success.docs[0]
    const ts = doc?.finishedAt ?? doc?.startedAt
    lastSuccessAt = ts ? new Date(ts) : null
  }

  return { lastAt: lastAt ? new Date(lastAt) : null, lastStatus, lastSuccessAt }
}
