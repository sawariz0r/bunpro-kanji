'use client'

import { useState, useTransition } from 'react'

import { Button, cn } from '../_ui/primitives'
import { getSyncStatus, syncNow, type SyncStatus } from './actions'

const COUNT_LABELS: Record<string, string> = {
  vocab: 'vocab',
  kanji: 'kanji',
  anchors: 'anchors',
  newCards: 'new cards',
  patched: 'patched',
  knownChars: 'known kanji',
}

function countEntries(counts: unknown): Array<[string, number]> {
  if (!counts || typeof counts !== 'object' || Array.isArray(counts)) return []
  return Object.entries(counts).filter(
    (entry): entry is [string, number] => typeof entry[1] === 'number',
  )
}

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`
  const d = Math.floor(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

function hhmm(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const STATUS_HUE: Record<string, string> = {
  success: 'var(--color-correct)',
  error: 'var(--color-wrong)',
  running: 'var(--color-accent)',
}

type Note = { tone: 'ok' | 'warn' | 'err'; text: string }

const NOTE_TONE: Record<Note['tone'], string> = {
  ok: 'text-[var(--color-correct)]',
  warn: 'text-[var(--color-srs-master)]',
  err: 'text-[var(--color-wrong)]',
}

export function SyncPanel({ initial }: { initial: SyncStatus }) {
  const [status, setStatus] = useState<SyncStatus>(initial)
  const [note, setNote] = useState<Note | null>(null)
  const [pending, startTransition] = useTransition()

  function onSyncNow() {
    setNote(null)
    startTransition(async () => {
      const result = await syncNow()
      if (result.ok) {
        setNote({ tone: 'ok', text: 'Sync complete.' })
        setStatus(await getSyncStatus())
      } else if (result.reason === 'cooldown') {
        setNote({
          tone: 'warn',
          text: `Manual sync is limited to once an hour — next allowed at ${hhmm(result.nextAllowedAt)}.`,
        })
      } else {
        setNote({
          tone: 'err',
          text: `Sync failed: ${result.message} Study keeps working from your local data.`,
        })
      }
    })
  }

  const when = status?.finishedAt ?? status?.startedAt ?? null
  const counts = countEntries(status?.counts)
  const hue = (status?.status && STATUS_HUE[status.status]) || 'var(--color-faint)'

  return (
    <div className="mt-4">
      {status ? (
        <>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: hue }} />
              <span className="font-medium capitalize">{status.status ?? 'unknown'}</span>
            </span>
            {when && (
              <span className="text-[var(--color-muted)]" suppressHydrationWarning>
                · {timeAgo(when)}
              </span>
            )}
            {status.trigger && (
              <span className="text-[var(--color-faint)]">· {status.trigger}</span>
            )}
          </div>
          {counts.length > 0 && (
            <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[var(--color-muted)]">
              {counts.map(([key, value]) => (
                <div key={key} className="flex items-baseline gap-1.5">
                  <dd className="font-semibold tabular-nums text-[var(--color-fg)]">{value}</dd>
                  <dt>{COUNT_LABELS[key] ?? key}</dt>
                </div>
              ))}
            </dl>
          )}
        </>
      ) : (
        <p className="text-sm text-[var(--color-muted)]">No sync runs recorded yet.</p>
      )}

      <div className="mt-5 flex items-center gap-4">
        <Button type="button" onClick={onSyncNow} disabled={pending}>
          {pending ? 'Syncing…' : 'Sync now'}
        </Button>
        {note && (
          <p role="status" className={cn('text-sm', NOTE_TONE[note.tone])}>
            {note.text}
          </p>
        )}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[var(--color-faint)]">
        Pulls your latest vocab reviews from Bunpro and refreshes the kanji graph. Runs nightly on
        its own; manual syncs are limited to once an hour to stay gentle on the API.
      </p>
    </div>
  )
}
