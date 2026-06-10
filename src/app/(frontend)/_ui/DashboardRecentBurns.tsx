import type { BurnedCard } from '@/lib/dashboard'
import { timeAgo } from '@/lib/dashboard'

import { Card } from './primitives'

/** Recently burned kanji (stage 9) as glyph chips, newest first. */
export function DashboardRecentBurns({ burned }: { burned: BurnedCard[] }) {
  return (
    <Card className="p-6">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">
        Recently burned
      </h2>

      {burned.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--color-muted)]">
          Nothing burned yet — they&rsquo;re coming.
        </p>
      ) : (
        <ul className="mt-4 flex flex-wrap gap-2">
          {burned.map((b) => (
            <li
              key={b.kanjiChar}
              className="flex items-center gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2"
            >
              <span
                className="font-kanji text-2xl leading-none"
                style={{ color: 'var(--color-srs-master)' }}
              >
                {b.kanjiChar}
              </span>
              {b.burnedAt && (
                <span className="text-[0.7rem] text-[var(--color-faint)]">
                  {timeAgo(b.burnedAt)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
