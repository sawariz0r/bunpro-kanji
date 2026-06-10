import type { ForecastDay } from '@/lib/dashboard'

import { Card } from './primitives'

/**
 * 7-day review forecast as pure-CSS bars. Excludes already-due cards (those
 * live in the "Reviews due" CTA above), so "Today" = reviews still to come.
 */
export function DashboardForecast({ days }: { days: ForecastDay[] }) {
  const max = Math.max(1, ...days.map((d) => d.count))
  const total = days.reduce((sum, d) => sum + d.count, 0)

  return (
    <Card className="p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">
          Review forecast
        </h2>
        <span className="text-xs tabular-nums text-[var(--color-faint)]">
          {total} upcoming this week
        </span>
      </div>

      {total === 0 ? (
        <p className="mt-4 text-sm text-[var(--color-muted)]">
          No reviews scheduled in the next 7 days.
        </p>
      ) : (
        <div className="mt-5 flex items-end gap-2 sm:gap-3" role="img" aria-label="Upcoming reviews per day, next 7 days">
          {days.map((d, i) => {
            const h = d.count === 0 ? 0 : Math.max(8, Math.round((d.count / max) * 100))
            return (
              <div
                key={i}
                className="flex flex-1 flex-col items-center gap-1.5"
                aria-label={`${d.label}: ${d.count} review${d.count === 1 ? '' : 's'}`}
              >
                <span
                  className={`text-xs tabular-nums ${d.count === 0 ? 'text-[var(--color-faint)]' : 'text-[var(--color-muted)]'}`}
                >
                  {d.count}
                </span>
                <div className="flex h-24 w-full items-end">
                  {d.count === 0 ? (
                    <div className="h-px w-full rounded-full bg-[var(--color-border-bright)]" />
                  ) : (
                    <div
                      className="w-full rounded-t-md"
                      style={{
                        height: `${h}%`,
                        background:
                          'linear-gradient(to top, color-mix(in oklab, var(--color-accent) 55%, transparent), var(--color-accent))',
                      }}
                    />
                  )}
                </div>
                <span
                  className={`text-[0.65rem] font-medium uppercase tracking-wide ${i === 0 ? 'text-[var(--color-muted)]' : 'text-[var(--color-faint)]'}`}
                >
                  {d.label}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
