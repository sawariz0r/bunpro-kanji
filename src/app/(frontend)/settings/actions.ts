'use server'

/**
 * Settings server actions (SPEC §8 M3-03).
 *
 * Surface:
 *  - getSettings()     — the `settings` global (Payload fills defaults).
 *  - updateSettings()  — validate + persist study prefs.
 *  - getTokenStatus()  — { present } ONLY. The Bunpro token value is NEVER
 *                        returned, logged, or otherwise exposed.
 *  - getSyncStatus()   — latest syncRuns summary for the UI.
 *  - syncNow()         — manual sync, gated by BUNPRO.manualSyncCooldownMs.
 */

import { getPayload } from 'payload'

import config from '@/payload.config'
import { BUNPRO, LESSONS } from '@/config'
import { runSync } from '@/lib/sync'
import type { Setting } from '@/payload-types'

async function payloadInstance() {
  return getPayload({ config })
}

export type SettingsView = {
  lessonBatchSize: number
  dailyLessonCap: number
  treatBunproKnownAsLearned: boolean
}

export type UpdateSettingsResult =
  | { ok: true; settings: SettingsView }
  | { ok: false; error: string }

export type SyncStatus = {
  status: string | null
  finishedAt: string | null
  startedAt: string | null
  trigger: string | null
  counts: unknown
} | null

export type SyncNowResult =
  | { ok: true; counts: unknown }
  | { ok: false; reason: 'cooldown'; nextAllowedAt: string }
  | { ok: false; reason: 'error'; message: string }

function toView(doc: Setting): SettingsView {
  return {
    lessonBatchSize: doc.lessonBatchSize ?? LESSONS.batchSize,
    dailyLessonCap: doc.dailyLessonCap ?? LESSONS.dailyCap,
    treatBunproKnownAsLearned: doc.treatBunproKnownAsLearned ?? true,
  }
}

export async function getSettings(): Promise<SettingsView> {
  const payload = await payloadInstance()
  const doc = (await payload.findGlobal({ slug: 'settings' })) as Setting
  return toView(doc)
}

export async function updateSettings(input: {
  lessonBatchSize: number
  dailyLessonCap: number
  treatBunproKnownAsLearned: boolean
}): Promise<UpdateSettingsResult> {
  const batchSize = Number(input.lessonBatchSize)
  const dailyCap = Number(input.dailyLessonCap)

  const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0
  if (!isPositiveInt(batchSize)) {
    return { ok: false, error: 'Lesson batch size must be a positive whole number.' }
  }
  if (!isPositiveInt(dailyCap)) {
    return { ok: false, error: 'Daily lesson cap must be a positive whole number.' }
  }
  if (batchSize > dailyCap) {
    return { ok: false, error: 'Batch size cannot exceed the daily cap.' }
  }

  const payload = await payloadInstance()
  const doc = (await payload.updateGlobal({
    slug: 'settings',
    data: {
      lessonBatchSize: batchSize,
      dailyLessonCap: dailyCap,
      treatBunproKnownAsLearned: Boolean(input.treatBunproKnownAsLearned),
    },
  })) as Setting

  return { ok: true, settings: toView(doc) }
}

/**
 * Whether a Bunpro API token is configured. Returns ONLY a boolean — the token
 * value is never read into a return, log, or error message.
 */
export async function getTokenStatus(): Promise<{ present: boolean }> {
  return { present: Boolean(process.env.BUNPRO_API_TOKEN) }
}

export async function getSyncStatus(): Promise<SyncStatus> {
  const payload = await payloadInstance()
  const { docs } = await payload.find({
    collection: 'syncRuns',
    sort: '-startedAt',
    limit: 1,
    depth: 0,
  })
  const doc = docs[0]
  if (!doc) return null
  return {
    status: doc.status ?? null,
    finishedAt: doc.finishedAt ?? null,
    startedAt: doc.startedAt ?? null,
    trigger: doc.trigger ?? null,
    counts: doc.counts ?? null,
  }
}

/**
 * Trigger a manual sync, enforcing the manual cooldown WITHOUT touching the
 * network if it's still active. The cooldown is measured from the most recent
 * `trigger='manual'` run's `startedAt`.
 */
export async function syncNow(): Promise<SyncNowResult> {
  const payload = await payloadInstance()

  const { docs } = await payload.find({
    collection: 'syncRuns',
    where: { trigger: { equals: 'manual' } },
    sort: '-startedAt',
    limit: 1,
    depth: 0,
  })
  const last = docs[0]
  if (last?.startedAt) {
    const lastAt = new Date(last.startedAt).getTime()
    const elapsed = Date.now() - lastAt
    if (elapsed < BUNPRO.manualSyncCooldownMs) {
      const nextAllowedAt = new Date(lastAt + BUNPRO.manualSyncCooldownMs).toISOString()
      return { ok: false, reason: 'cooldown', nextAllowedAt }
    }
  }

  try {
    const result = await runSync('manual')
    return { ok: true, counts: result.counts }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sync failed.'
    return { ok: false, reason: 'error', message }
  }
}
