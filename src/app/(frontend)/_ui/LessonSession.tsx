'use client'

import { useCallback, useEffect, useState } from 'react'

import type { StudyItem } from '@/lib/study/types'

import { Button, cn } from './primitives'
import { RevealPanel } from './RevealPanel'
import { StudySession } from './StudySession'

type Phase = 'intro' | 'teach' | 'quiz'

/**
 * The lesson flow (SPEC §6): teach a batch of new kanji, then quiz them.
 *
 * - Intro: a framed "N new kanji" screen with a Begin button (like Placement).
 * - Teach: page through each kanji's teaching card (≈ the reveal — glyph,
 *   meanings, on/kun, anchor words), keyboard-driven.
 * - Quiz: hand the same batch to <StudySession mode="lesson">, which runs the
 *   meaning+reading loop and on completion calls submitSession(result,'lesson'),
 *   entering passed cards into SRS at stage 1.
 */
export function LessonSession({ items }: { items: StudyItem[] }) {
  const [phase, setPhase] = useState<Phase>('intro')

  if (phase === 'quiz') return <StudySession items={items} mode="lesson" />

  if (phase === 'teach') {
    return <TeachPhase items={items} onDone={() => setPhase('quiz')} />
  }

  return (
    <div className="anim-rise mx-auto max-w-xl py-12">
      <span className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[var(--color-meaning)]">
        Lessons
      </span>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">
        {items.length} new {items.length === 1 ? 'kanji' : 'kanji'}
      </h1>
      <div className="mt-5 space-y-4 text-[var(--color-muted)]">
        <p>
          Meet the next batch of kanji, ranked so the ones best supported by words you already know
          come first. We&apos;ll teach each one — its meanings, readings, and the words it lives in —
          then quiz the batch.
        </p>
        <p>
          Pass a kanji and it enters your reviews at the first stage. Take your time on the teaching
          cards; there&apos;s no clock here.
        </p>
      </div>
      <div className="mt-8">
        <Button variant="primary" size="lg" onClick={() => setPhase('teach')} autoFocus>
          Begin lesson
        </Button>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------- teach phase */

function TeachPhase({ items, onDone }: { items: StudyItem[]; onDone: () => void }) {
  const [i, setI] = useState(0)
  const total = items.length
  const isLast = i + 1 >= total

  const next = useCallback(() => {
    if (isLast) {
      onDone()
      return
    }
    setI((n) => Math.min(total - 1, n + 1))
  }, [isLast, onDone, total])

  const prev = useCallback(() => {
    setI((n) => Math.max(0, n - 1))
  }, [])

  // keyboard: Right/Enter advance (→ quiz on the last card), Left goes back.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault()
        next()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        prev()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [next, prev])

  const item = items[i]

  return (
    <div className="anim-rise">
      <div className="flex items-center gap-4">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
          <div
            className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-300 ease-out"
            style={{ width: `${Math.round(((i + 1) / total) * 100)}%` }}
          />
        </div>
        <span className="shrink-0 tabular-nums text-sm text-[var(--color-muted)]">
          {i + 1}/{total}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-center">
        <span className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[var(--color-meaning)]">
          Learn
        </span>
      </div>

      <div
        key={item.cardId}
        className="anim-rise mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8"
      >
        <RevealPanel data={item} />
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <Button
          variant="quiet"
          onClick={prev}
          disabled={i === 0}
          className={cn(i === 0 && 'invisible')}
        >
          Back
        </Button>
        <div className="flex items-center gap-3">
          <span className="text-sm text-[var(--color-faint)]">
            Press <Kbd>Enter</Kbd> to {isLast ? 'start quiz' : 'continue'}
          </span>
          <Button variant="primary" size="lg" onClick={next} autoFocus>
            {isLast ? 'Start quiz' : 'Next'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-[var(--color-border-bright)] bg-[var(--color-surface-2)] px-1.5 py-0.5 font-sans text-[0.7rem] text-[var(--color-muted)]">
      {children}
    </kbd>
  )
}
