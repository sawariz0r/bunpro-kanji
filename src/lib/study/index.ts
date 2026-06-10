/**
 * Study-layer barrel.
 *
 * NOTE: this barrel re-exports the server modules (queue/apply/reveal), which
 * import `payload`/`fs`. For client components, import the pure pieces directly
 * from their modules instead of from here:
 *   - `@/lib/study/check`  (answer-checking)
 *   - `@/lib/study/types`  (shared shapes)
 *   - `@/lib/study/labels` (srsGroup → label)
 */

// Pure / client-safe surface.
export * from './types'
export {
  normalizeMeaning,
  normalizeReading,
  levenshtein,
  checkMeaning,
  checkReading,
} from './check'
export { srsGroupLabel, srsGroupOrdinal } from './labels'

// Server-only surface.
export { buildReviewQueue, buildCalibrationQueue, buildLessonBatch } from './queue'
export { applySession } from './apply'
export { buildReveal } from './reveal'
