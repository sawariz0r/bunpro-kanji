'use server'

/**
 * Study server actions (STUDY.md "Server API").
 *
 * Thin wrappers over `src/lib/study/*` that obtain a Payload Local API instance
 * and delegate. Imported by the review/calibration/lesson UI in later tasks.
 */

import { getPayload } from 'payload'

import config from '@/payload.config'
import {
  buildReviewQueue,
  buildCalibrationQueue,
  buildLessonBatch,
  applySession,
  buildReveal,
} from '@/lib/study'
import type { SessionResult, SessionSummary, StudyItem, StudyMode, RevealPayload } from '@/lib/study'

async function payloadInstance() {
  return getPayload({ config })
}

export async function getReviewQueue(limit?: number): Promise<StudyItem[]> {
  const payload = await payloadInstance()
  return buildReviewQueue(payload, limit)
}

export async function getCalibrationQueue(limit?: number): Promise<StudyItem[]> {
  const payload = await payloadInstance()
  return buildCalibrationQueue(payload, limit)
}

export async function getLessonBatch(): Promise<StudyItem[]> {
  const payload = await payloadInstance()
  return buildLessonBatch(payload)
}

export async function submitSession(
  result: SessionResult,
  mode: StudyMode,
): Promise<SessionSummary> {
  const payload = await payloadInstance()
  return applySession(payload, result, mode)
}

export async function getReveal(cardId: string): Promise<RevealPayload> {
  const payload = await payloadInstance()
  return buildReveal(payload, cardId)
}
