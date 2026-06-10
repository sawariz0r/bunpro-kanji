'use client'

import { useState } from 'react'

import type { StudyItem } from '@/lib/study/types'

import { Button } from './primitives'
import { StudySession } from './StudySession'

/**
 * Placement is a framed activity, not a quiz ambush. We explain what it does,
 * then run a normal meaning+reading session in calibration mode.
 */
export function PlacementSession({ items }: { items: StudyItem[] }) {
  const [started, setStarted] = useState(false)

  if (started) return <StudySession items={items} mode="calibration" />

  return (
    <div className="anim-rise mx-auto max-w-xl py-12">
      <span className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[var(--color-meaning)]">
        Placement
      </span>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">
        {items.length} kanji to verify
      </h1>
      <div className="mt-5 space-y-4 text-[var(--color-muted)]">
        <p>
          We seeded provisional levels from the words you already know in Bunpro. Placement confirms
          each one with a quick meaning + reading check.
        </p>
        <p>
          Get both right and the kanji locks in at its seeded level. Miss either and it drops to the
          start so you can build it up properly. No streaks, no penalties — just an honest snapshot
          of where you stand.
        </p>
      </div>
      <div className="mt-8">
        <Button variant="primary" size="lg" onClick={() => setStarted(true)} autoFocus>
          Begin placement
        </Button>
      </div>
    </div>
  )
}
