/**
 * Typed error for a failed live sync. The orchestrator marks the SyncRun
 * `status: 'error'` and rethrows this, leaving the existing DB intact (fail
 * soft — study continues from local data, SPEC §7 resilience).
 */
export class SyncError extends Error {
  readonly cause?: unknown

  constructor(message: string, cause?: unknown) {
    super(message)
    this.name = 'SyncError'
    this.cause = cause
  }
}
