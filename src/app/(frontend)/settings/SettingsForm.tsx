'use client'

import { useState, useTransition } from 'react'

import { Button, cn } from '../_ui/primitives'
import { updateSettings, type SettingsView } from './actions'

const NUMBER_INPUT =
  'h-11 w-24 rounded-lg border border-[var(--color-border-bright)] bg-[var(--color-bg)] ' +
  'px-3 text-center text-base tabular-nums outline-none transition-colors ' +
  'focus:border-[var(--color-accent)] placeholder:text-[var(--color-faint)]'

function Row({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string
  hint: string
  htmlFor?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-5">
      <div>
        <label htmlFor={htmlFor} className="text-sm font-medium text-[var(--color-fg)]">
          {label}
        </label>
        <p className="mt-1 text-xs text-[var(--color-muted)]">{hint}</p>
      </div>
      {children}
    </div>
  )
}

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]',
        'focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]',
        checked
          ? 'border-transparent bg-[var(--color-accent)]'
          : 'border-[var(--color-border-bright)] bg-[var(--color-surface-2)]',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'absolute left-1 top-1 h-[1.15rem] w-[1.15rem] rounded-full transition-transform duration-150',
          checked ? 'translate-x-5 bg-[#0b0b0f]' : 'translate-x-0 bg-[var(--color-faint)]',
        )}
      />
    </button>
  )
}

export function SettingsForm({ initial }: { initial: SettingsView }) {
  const [batchSize, setBatchSize] = useState(String(initial.lessonBatchSize))
  const [dailyCap, setDailyCap] = useState(String(initial.dailyLessonCap))
  const [treatKnown, setTreatKnown] = useState(initial.treatBunproKnownAsLearned)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    startTransition(async () => {
      const result = await updateSettings({
        lessonBatchSize: Number(batchSize),
        dailyLessonCap: Number(dailyCap),
        treatBunproKnownAsLearned: treatKnown,
      })
      if (result.ok) {
        setBatchSize(String(result.settings.lessonBatchSize))
        setDailyCap(String(result.settings.dailyLessonCap))
        setTreatKnown(result.settings.treatBunproKnownAsLearned)
        setMessage({ ok: true, text: 'Saved.' })
      } else {
        setMessage({ ok: false, text: result.error })
      }
    })
  }

  return (
    <form onSubmit={onSubmit} className="mt-1 divide-y divide-[var(--color-border)]">
      <Row
        label="Lesson batch size"
        hint="New kanji taught per lesson session."
        htmlFor="lesson-batch-size"
      >
        <input
          id="lesson-batch-size"
          type="number"
          min={1}
          inputMode="numeric"
          value={batchSize}
          onChange={(e) => setBatchSize(e.target.value)}
          className={NUMBER_INPUT}
        />
      </Row>

      <Row
        label="Daily lesson cap"
        hint="Most new kanji introduced in a single day."
        htmlFor="daily-lesson-cap"
      >
        <input
          id="daily-lesson-cap"
          type="number"
          min={1}
          inputMode="numeric"
          value={dailyCap}
          onChange={(e) => setDailyCap(e.target.value)}
          className={NUMBER_INPUT}
        />
      </Row>

      <Row
        label="Treat Bunpro-known kanji as pre-learned"
        hint="Seed kanji you already know on Bunpro past the lesson stage — placement still verifies them."
      >
        <Switch
          checked={treatKnown}
          onChange={setTreatKnown}
          label="Treat Bunpro-known kanji as pre-learned"
        />
      </Row>

      <div className="flex items-center gap-4 pt-5">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
        {message && (
          <p
            role="status"
            className={cn(
              'text-sm',
              message.ok ? 'text-[var(--color-correct)]' : 'text-[var(--color-wrong)]',
            )}
          >
            {message.text}
          </p>
        )}
      </div>
    </form>
  )
}
