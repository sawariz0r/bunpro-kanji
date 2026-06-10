import type { StageBucket } from '@/lib/dashboard'

import { Card } from './primitives'

/**
 * Stage distribution: one segmented horizontal bar over the whole deck, plus a
 * legend with per-bucket counts (Unlearned → Burned, WaniKani-familiar names).
 */
export function DashboardStageChart({ buckets }: { buckets: StageBucket[] }) {
  const total = buckets.reduce((sum, b) => sum + b.count, 0)

  return (
    <Card className="p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">
          Stage distribution
        </h2>
        <span className="text-xs tabular-nums text-[var(--color-faint)]">{total} kanji</span>
      </div>

      {total === 0 ? (
        <p className="mt-4 text-sm text-[var(--color-muted)]">No cards yet — sync to begin.</p>
      ) : (
        <>
          <div
            className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-[var(--color-surface-2)]"
            role="img"
            aria-label={buckets.map((b) => `${b.label}: ${b.count}`).join(', ')}
          >
            {buckets.map(
              (b) =>
                b.count > 0 && (
                  <div
                    key={b.key}
                    className="h-full min-w-[3px]"
                    style={{
                      flexGrow: b.count,
                      background: `color-mix(in oklab, ${b.hue} 80%, transparent)`,
                    }}
                  />
                ),
            )}
          </div>

          <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-3">
            {buckets.map((b) => (
              <li key={b.key} className="flex items-center gap-2 text-sm">
                <span
                  aria-hidden
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: b.hue }}
                />
                <span className="text-[var(--color-muted)]">{b.label}</span>
                <span className="ml-auto tabular-nums text-[var(--color-fg)]">{b.count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}
