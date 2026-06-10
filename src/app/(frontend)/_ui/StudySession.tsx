'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as wanakana from 'wanakana'

import { checkMeaning, checkReading } from '@/lib/study/check'
import type { SessionResult, SessionSummary, StudyItem, StudyMode } from '@/lib/study/types'

import { submitSession } from '../study/actions'
import { Button, cn, KanjiGlyph, KanjiInWord } from './primitives'
import { RevealPanel } from './RevealPanel'
import { SessionSummaryView } from './SessionSummary'

/* ------------------------------------------------------------ queue */

type QTask = {
  cardId: string
  kind: 'meaning' | 'reading' | 'contrast'
  // for reading/contrast prompts:
  word?: string
  acceptable?: string[]
  word2?: string
  acceptable2?: string[]
  // which sub-prompt of a contrast (0 = first word, 1 = second). meaning/reading = 0.
}

type CardAcc = {
  cardId: string
  kanji: string
  taskResults: { meaning?: boolean; reading?: boolean; contrast?: boolean }
  answers: SessionResult['items'][number]['answers']
  remaining: number
}

/**
 * Build an interleaved task queue. Round-robin across cards so consecutive
 * tasks come from different kanji, but every task for a card is preserved.
 */
function buildQueue(items: StudyItem[]): QTask[] {
  const perCard: QTask[][] = items.map((item) =>
    item.tasks.map((t) => ({
      cardId: item.cardId,
      kind: t.type,
      word: t.word,
      acceptable: t.acceptableReadings,
      word2: t.word2,
      acceptable2: t.acceptableReadings2,
    })),
  )
  const queue: QTask[] = []
  let added = true
  let round = 0
  while (added) {
    added = false
    for (const tasks of perCard) {
      if (round < tasks.length) {
        queue.push(tasks[round])
        added = true
      }
    }
    round++
  }
  return queue
}

const ACCENT: Record<QTask['kind'], { color: string; soft: string; label: string }> = {
  meaning: { color: 'var(--color-meaning)', soft: 'var(--color-meaning-soft)', label: 'Meaning' },
  reading: { color: 'var(--color-reading)', soft: 'var(--color-reading-soft)', label: 'Reading' },
  contrast: { color: 'var(--color-reading)', soft: 'var(--color-reading-soft)', label: 'Reading · contrast' },
}

type Phase = 'input' | 'correct' | 'wrong' | 'reveal' | 'summary'

/* ----------------------------------------------------- component */

export function StudySession({ items, mode }: { items: StudyItem[]; mode: StudyMode }) {
  const itemById = useMemo(() => {
    const m = new Map<string, StudyItem>()
    for (const it of items) m.set(it.cardId, it)
    return m
  }, [items])

  const queue = useMemo(() => buildQueue(items), [items])

  const accRef = useRef<Map<string, CardAcc>>(new Map())
  if (accRef.current.size === 0 && items.length > 0) {
    for (const it of items) {
      accRef.current.set(it.cardId, {
        cardId: it.cardId,
        kanji: it.kanji,
        taskResults: {},
        answers: [],
        remaining: it.tasks.length,
      })
    }
  }

  const [qi, setQi] = useState(0)
  // contrast has two sub-prompts; subStep tracks which word we're answering.
  const [subStep, setSubStep] = useState(0)
  const [phase, setPhase] = useState<Phase>('input')
  const [value, setValue] = useState('')
  const [lastCorrect, setLastCorrect] = useState(0)
  const [revealCardId, setRevealCardId] = useState<string | null>(null)
  const [summary, setSummary] = useState<SessionSummary | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // first-of-contrast correctness held until both are answered
  const contrastFirstRef = useRef<boolean>(true)

  const inputRef = useRef<HTMLInputElement | null>(null)
  const task = queue[qi]
  const isReadingKind = task && (task.kind === 'reading' || task.kind === 'contrast')

  // wanakana binding for reading inputs (romaji -> kana, IME-style).
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    if (isReadingKind && phase === 'input') {
      wanakana.bind(el, { IMEMode: 'toHiragana' })
      return () => {
        try {
          wanakana.unbind(el)
        } catch {
          /* element already gone */
        }
      }
    }
  }, [isReadingKind, phase, qi, subStep])

  // focus the input each time we enter an input phase.
  useEffect(() => {
    if (phase === 'input') inputRef.current?.focus()
  }, [phase, qi, subStep])

  const finish = useCallback(async () => {
    setSubmitting(true)
    setError(null)
    const result: SessionResult = {
      items: items.map((it) => {
        const acc = accRef.current.get(it.cardId)!
        return { cardId: it.cardId, taskResults: acc.taskResults, answers: acc.answers }
      }),
    }
    try {
      const s = await submitSession(result, mode)
      setSummary(s)
      setPhase('summary')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to submit session.')
    } finally {
      setSubmitting(false)
    }
  }, [items, mode])

  // advance to the next task or reveal/summary.
  const advance = useCallback(() => {
    const nextQi = qi + 1
    if (nextQi >= queue.length) {
      // session done; submit happens after final reveal closes (handled below).
      void finish()
      return
    }
    setQi(nextQi)
    setSubStep(0)
    setValue('')
    setPhase('input')
  }, [qi, queue.length, finish])

  // called when a card has no remaining tasks: show its reveal, then advance.
  const showRevealThenAdvance = useCallback(
    (cardId: string) => {
      setRevealCardId(cardId)
      setPhase('reveal')
    },
    [],
  )

  const closeReveal = useCallback(() => {
    setRevealCardId(null)
    advance()
  }, [advance])

  const submitAnswer = useCallback(() => {
    if (!task) return
    const answer = value
    let correct: boolean
    let word: string | undefined

    if (task.kind === 'meaning') {
      const item = itemById.get(task.cardId)!
      correct = checkMeaning(answer, item.meanings, item.synonyms)
    } else if (task.kind === 'reading') {
      correct = checkReading(answer, task.acceptable ?? [])
      word = task.word
    } else {
      // contrast: two reading sub-prompts; both must pass.
      if (subStep === 0) {
        const ok = checkReading(answer, task.acceptable ?? [])
        word = task.word
        contrastFirstRef.current = ok
        recordAnswer(task.cardId, 'contrast', answer, ok, word)
        // move to second sub-prompt without finalizing the card.
        if (ok) {
          flashThen('correct', () => {
            setSubStep(1)
            setValue('')
            setPhase('input')
          })
        } else {
          setPhase('wrong')
        }
        return
      }
      const ok2 = checkReading(answer, task.acceptable2 ?? [])
      word = task.word2
      correct = contrastFirstRef.current && ok2
      recordAnswer(task.cardId, 'contrast', answer, ok2, word)
      finalizeTask(task.cardId, 'contrast', correct)
      flashAndAdvanceCard(task.cardId, correct)
      return
    }

    recordAnswer(task.cardId, task.kind, answer, correct, word)
    finalizeTask(task.cardId, task.kind, correct)
    flashAndAdvanceCard(task.cardId, correct)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task, value, subStep, itemById])

  function recordAnswer(
    cardId: string,
    kind: 'meaning' | 'reading' | 'contrast',
    answer: string,
    ok: boolean,
    word?: string,
  ) {
    const acc = accRef.current.get(cardId)!
    acc.answers.push({ task: kind, answer, correct: ok, word })
  }

  function finalizeTask(cardId: string, kind: 'meaning' | 'reading' | 'contrast', ok: boolean) {
    const acc = accRef.current.get(cardId)!
    acc.taskResults[kind] = ok
    acc.remaining = Math.max(0, acc.remaining - 1)
    if (ok) setLastCorrect((c) => c + 1)
  }

  // flash feedback, then run a continuation (used by contrast sub-step 1).
  function flashThen(p: 'correct' | 'wrong', cont: () => void) {
    setPhase(p)
    if (p === 'correct') window.setTimeout(cont, 480)
  }

  // flash correct/wrong; on advance, reveal the card if it's complete.
  function flashAndAdvanceCard(cardId: string, ok: boolean) {
    setPhase(ok ? 'correct' : 'wrong')
    // correct auto-advances after a beat; wrong waits for Enter.
    if (ok) window.setTimeout(() => afterFlash(cardId), 520)
  }

  function afterFlash(cardId: string) {
    const acc = accRef.current.get(cardId)!
    if (acc.remaining === 0) {
      showRevealThenAdvance(cardId)
    } else {
      advance()
    }
  }

  // keyboard: Enter submits / advances.
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      if (phase === 'input') {
        if (value.trim().length === 0) return
        submitAnswer()
      } else if (phase === 'wrong') {
        // advance from a wrong answer.
        if (task) afterFlash(task.cardId)
      } else if (phase === 'reveal') {
        closeReveal()
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phase, value, submitAnswer, task, closeReveal],
  )

  // global Enter when no input can be focused: the reveal screen, and the
  // wrong-answer state (the input is disabled there, so its own onKeyDown
  // never fires).
  useEffect(() => {
    if (phase !== 'reveal' && phase !== 'wrong') return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        if (phase === 'wrong') {
          if (task) afterFlash(task.cardId)
        } else {
          closeReveal()
        }
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, closeReveal, task])

  /* -------------------------------------------------- render: summary */

  if (phase === 'summary') {
    return summary ? (
      <SessionSummaryView summary={summary} mode={mode} />
    ) : (
      <div className="py-24 text-center text-[var(--color-muted)]">
        {error ? (
          <div className="flex flex-col items-center gap-4">
            <p className="text-[var(--color-wrong)]">{error}</p>
            <Button variant="ghost" onClick={() => void finish()}>
              Retry submit
            </Button>
          </div>
        ) : (
          'Saving your progress…'
        )}
      </div>
    )
  }

  if (submitting) {
    return <div className="py-24 text-center text-[var(--color-muted)]">Saving your progress…</div>
  }

  /* -------------------------------------------------- render: reveal */

  if (phase === 'reveal' && revealCardId) {
    const item = itemById.get(revealCardId)!
    const isLast = qi + 1 >= queue.length
    return (
      <div className="anim-rise">
        <ProgressBar done={qi + 1} total={queue.length} correct={lastCorrect} />
        <div className="mt-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
          <RevealPanel data={item} />
        </div>
        <div className="mt-6 flex items-center justify-end gap-3">
          <span className="text-sm text-[var(--color-faint)]">
            Press <Kbd>Enter</Kbd> to continue
          </span>
          <Button variant="primary" size="lg" onClick={closeReveal} autoFocus>
            {isLast ? 'Finish session' : 'Continue'}
          </Button>
        </div>
      </div>
    )
  }

  /* -------------------------------------------------- render: task */

  if (!task) {
    return <div className="py-24 text-center text-[var(--color-muted)]">Nothing to study.</div>
  }

  const item = itemById.get(task.cardId)!
  const accent = ACCENT[task.kind]
  const showAnswer = phase === 'wrong'
  const promptWord = task.kind === 'contrast' && subStep === 1 ? task.word2! : task.word
  const acceptableNow =
    task.kind === 'contrast' && subStep === 1 ? task.acceptable2 ?? [] : task.acceptable ?? []

  return (
    <div>
      <ProgressBar done={qi + (phase === 'input' ? 0 : 1)} total={queue.length} correct={lastCorrect} />

      {/* mode tag */}
      <div className="mt-8 flex items-center justify-center">
        <span
          className="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider"
          style={{ color: accent.color, background: accent.soft }}
        >
          {accent.label}
          {task.kind === 'contrast' && <> · {subStep + 1}/2</>}
        </span>
      </div>

      {/* prompt */}
      <div className="mt-8 flex min-h-[clamp(9rem,28vh,16rem)] items-center justify-center">
        {task.kind === 'meaning' ? (
          <KanjiGlyph
            key={task.cardId}
            char={item.kanji}
            size="hero"
            className={cn('anim-ink', phase === 'wrong' && 'anim-shake')}
          />
        ) : (
          <div
            className={cn(
              'flex flex-col items-center gap-3',
              phase === 'wrong' && 'anim-shake',
            )}
          >
            <KanjiInWord
              key={task.cardId + subStep}
              word={promptWord ?? item.kanji}
              target={item.kanji}
              accent={accent.color}
              className="anim-ink text-[clamp(3.5rem,16vw,7rem)] leading-none"
            />
            <span className="text-sm text-[var(--color-faint)]">
              Read the highlighted kanji in context
            </span>
          </div>
        )}
      </div>

      {/* input / feedback */}
      <div className="mx-auto mt-6 max-w-md">
        <div
          className={cn(
            'flex items-center rounded-xl border-2 bg-[var(--color-surface)] transition-colors',
            phase === 'correct' && 'anim-pulse',
          )}
          style={{
            borderColor:
              phase === 'correct'
                ? 'var(--color-correct)'
                : phase === 'wrong'
                  ? 'var(--color-wrong)'
                  : accent.color,
          }}
        >
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={phase !== 'input'}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            lang={isReadingKind ? 'ja' : 'en'}
            placeholder={
              task.kind === 'meaning' ? 'meaning in English' : 'reading in kana'
            }
            aria-label={task.kind === 'meaning' ? 'English meaning' : 'Kana reading'}
            className={cn(
              'h-14 w-full bg-transparent px-5 text-center text-xl outline-none placeholder:text-[var(--color-faint)]',
              isReadingKind && 'font-kanji',
            )}
          />
        </div>

        {/* feedback line */}
        <div className="mt-4 flex min-h-[3.5rem] flex-col items-center justify-center text-center">
          {phase === 'correct' && (
            <span className="text-[var(--color-correct)]">Correct</span>
          )}
          {showAnswer && (
            <div className="anim-rise flex flex-col items-center gap-1">
              <span className="text-sm text-[var(--color-wrong)]">Not quite</span>
              <span className="text-base text-[var(--color-fg)]">
                {task.kind === 'meaning' ? (
                  <>Answer: {item.meanings.slice(0, 3).join(', ')}</>
                ) : (
                  <>
                    Answer:{' '}
                    <span className="font-kanji text-[var(--color-reading)]">
                      {acceptableNow.join(' / ')}
                    </span>
                  </>
                )}
              </span>
              <span className="mt-1 text-xs text-[var(--color-faint)]">
                Press <Kbd>Enter</Kbd> to continue
              </span>
              <Button
                variant="ghost"
                size="md"
                className="mt-1"
                onClick={() => afterFlash(task.cardId)}
              >
                Continue
              </Button>
            </div>
          )}
          {phase === 'input' && (
            <span className="text-xs text-[var(--color-faint)]">
              Press <Kbd>Enter</Kbd> to submit
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

/* --------------------------------------------------------- helpers */

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-[var(--color-border-bright)] bg-[var(--color-surface-2)] px-1.5 py-0.5 font-sans text-[0.7rem] text-[var(--color-muted)]">
      {children}
    </kbd>
  )
}

function ProgressBar({
  done,
  total,
  correct,
}: {
  done: number
  total: number
  correct: number
}) {
  const pct = total === 0 ? 0 : Math.min(100, Math.round((done / total) * 100))
  return (
    <div className="flex items-center gap-4">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
        <div
          className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-300 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="shrink-0 tabular-nums text-sm text-[var(--color-muted)]">
        {Math.min(done, total)}/{total}
      </span>
      <span className="shrink-0 tabular-nums text-sm text-[var(--color-correct)]">
        {correct} correct
      </span>
    </div>
  )
}
