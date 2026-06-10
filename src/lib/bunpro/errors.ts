/**
 * Typed error so callers can fail soft (SPEC §7 resilience). Carries the HTTP
 * status and the request URL **with the auth token stripped** — the token is a
 * full-account credential and must never appear in errors (AGENTS §2.3).
 */
export class BunproApiError extends Error {
  readonly status: number
  /** URL with the auth param value redacted — never contains the token. */
  readonly url: string

  constructor(message: string, status: number, url: string) {
    super(message)
    this.name = 'BunproApiError'
    this.status = status
    this.url = url
  }
}
