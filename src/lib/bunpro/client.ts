/**
 * The single shared, polite, READ-ONLY Bunpro HTTP client (AGENTS §2, DECISIONS
 * D-05/D-10, SPEC §6). ALL Bunpro access goes through here. There are zero write
 * methods — only the verified-working GET endpoints from the brief's contract.
 *
 * Politeness, all enforced here:
 *  - auth: `?{authParam}=true` on every URL + `Authorization: Bearer $token` header.
 *  - throttle: a process-global promise-chained queue guarantees ≥ throttleMs
 *    between the *start* of consecutive outbound requests, across all callers.
 *  - retry: exponential backoff on 5xx (max maxRetries), then throw BunproApiError;
 *    4xx throws immediately (no retry).
 *  - cache: raw JSON cached to disk under data/cache/bunpro/ keyed by a sanitized
 *    URL (token never in the key — it lives in a header, not the URL). Vocab detail
 *    is cached permanently. `{ fresh: true }` bypasses the read; on network failure
 *    a cached copy is returned stale rather than thrown (fail soft).
 *
 * The token is read from env at call time and never logged, thrown, or keyed.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { BUNPRO, DATASETS } from '@/config'
import { BunproApiError } from './errors'
import type {
  BunproLevel,
  BunproUser,
  BunproUserDue,
  BunproUserQueue,
  SrsLevelDetails,
  UserFurigana,
  VocabDetail,
} from './types'

export interface BunproClientOptions {
  /** Injected fetch (tests). Defaults to the global `fetch`. */
  fetch?: typeof fetch
  /**
   * Cache root dir. Defaults to env `BUNPRO_CACHE_DIR`, else `data/cache/bunpro`
   * (DECISIONS D-10). Injectable so tests use a temp dir.
   */
  cacheDir?: string
}

export interface RequestOptions {
  /** Bypass the disk cache read and force a fresh fetch (used by sync). */
  fresh?: boolean
  /** Cache permanently (no expiry). Vocab detail uses this. */
  permanent?: boolean
}

interface CacheEntry<T> {
  url: string
  fetchedAt: number
  body: T
}

/** Result of a cached fetch. `stale` is true when a network failure was served from cache. */
export interface FetchResult<T> {
  data: T
  fromCache: boolean
  stale: boolean
}

// ---------------------------------------------------------------------------
// Process-global throttle (module-level singleton, shared by every instance)
// ---------------------------------------------------------------------------

const throttle = {
  /** Tail of the promise chain; resolves when it's the next caller's turn. */
  chain: Promise.resolve(),
  /** Timestamp (ms) at which the most recently scheduled request may start. */
  nextStart: 0,
}

/**
 * Wait for this caller's turn, guaranteeing ≥ throttleMs between the *starts* of
 * consecutive requests across the whole process. Resolves when it's safe to fetch.
 */
function acquireSlot(): Promise<void> {
  const ready = throttle.chain.then(async () => {
    const now = Date.now()
    const startAt = Math.max(now, throttle.nextStart)
    throttle.nextStart = startAt + BUNPRO.throttleMs
    const wait = startAt - now
    if (wait > 0) await delay(wait)
  })
  // Keep the chain alive even if a caller rejects, so ordering is preserved.
  throttle.chain = ready.catch(() => {})
  return ready
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Reset the process-global throttle. For tests only — never call in app code. */
export function __resetThrottleForTests(): void {
  throttle.chain = Promise.resolve()
  throttle.nextStart = 0
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export class BunproClient {
  private readonly fetchImpl: typeof fetch
  private readonly cacheDir: string

  constructor(options: BunproClientOptions = {}) {
    this.fetchImpl = options.fetch ?? globalThis.fetch
    this.cacheDir =
      options.cacheDir ??
      process.env.BUNPRO_CACHE_DIR ??
      path.join(process.cwd(), DATASETS.cacheDir, 'bunpro')
  }

  // --- public typed endpoints (READ-ONLY) ----------------------------------

  /**
   * `GET /user_stats/srs_level_details?level={level}&reviewable_type=Vocab&page={page}`.
   * The ingest workhorse. `level` is restricted to BUNPRO.levels; others → throw.
   */
  async srsLevelDetails(
    level: BunproLevel,
    page = 1,
    options: RequestOptions = {},
  ): Promise<SrsLevelDetails> {
    if (!(BUNPRO.levels as readonly string[]).includes(level)) {
      throw new BunproApiError(
        `Invalid Bunpro level "${level}"; must be one of ${BUNPRO.levels.join(', ')}`,
        400,
        'srs_level_details',
      )
    }
    const url = this.buildUrl('/user_stats/srs_level_details', {
      level,
      reviewable_type: BUNPRO.reviewableType,
      page: String(page),
    })
    return (await this.request<SrsLevelDetails>(url, options)).data
  }

  /**
   * Paginate `srsLevelDetails` for a level via `pagy.next` until null, yielding
   * each page. This is what the sync job consumes. Always fetches fresh.
   */
  async *iterateSrsLevel(
    level: BunproLevel,
    options: RequestOptions = {},
  ): AsyncGenerator<SrsLevelDetails> {
    let page: number | null = 1
    while (page !== null) {
      const pageResult: SrsLevelDetails = await this.srsLevelDetails(level, page, {
        fresh: true,
        ...options,
      })
      yield pageResult
      page = pageResult.pagy?.next ?? null
    }
  }

  /**
   * `GET /reviewables/vocab/{urlencoded-slug-or-id}` — per-vocab detail (kana +
   * furigana). Cached **permanently** (~26KB each; never bulk-fetch).
   */
  async vocabDetail(slugOrId: string | number, options: RequestOptions = {}): Promise<VocabDetail> {
    const url = this.buildUrl(`/reviewables/vocab/${encodeURIComponent(String(slugOrId))}`)
    return (await this.request<VocabDetail>(url, { permanent: true, ...options })).data
  }

  /** `GET /user/user_furigana` → flat map of kanji marked known. */
  async userFurigana(options: RequestOptions = {}): Promise<UserFurigana> {
    const url = this.buildUrl('/user/user_furigana')
    return (await this.request<UserFurigana>(url, options)).data
  }

  /** `GET /user` — profile + settings (loose passthrough). */
  async user(options: RequestOptions = {}): Promise<BunproUser> {
    const url = this.buildUrl('/user')
    return (await this.request<BunproUser>(url, options)).data
  }

  /** `GET /user/due` — due counts. */
  async userDue(options: RequestOptions = {}): Promise<BunproUserDue> {
    const url = this.buildUrl('/user/due')
    return (await this.request<BunproUserDue>(url, options)).data
  }

  /** `GET /user/queue` — deck settings (loose passthrough). */
  async userQueue(options: RequestOptions = {}): Promise<BunproUserQueue> {
    const url = this.buildUrl('/user/queue')
    return (await this.request<BunproUserQueue>(url, options)).data
  }

  // --- core request pipeline ------------------------------------------------

  /**
   * Throttled + cached + retrying GET. Returns the parsed JSON plus cache flags.
   * On network failure, a cached copy is returned stale (fail soft); only when
   * there is no cache does the error propagate.
   */
  private async request<T>(url: string, options: RequestOptions): Promise<FetchResult<T>> {
    const cacheKey = cacheKeyFor(url)

    if (!options.fresh) {
      const cached = await this.readCache<T>(cacheKey)
      if (cached) return { data: cached.body, fromCache: true, stale: false }
    }

    try {
      const body = await this.fetchWithRetry<T>(url)
      await this.writeCache<T>(cacheKey, { url, fetchedAt: Date.now(), body })
      return { data: body, fromCache: false, stale: false }
    } catch (err) {
      // Fail soft: serve a stale cached copy if we have one.
      const cached = await this.readCache<T>(cacheKey)
      if (cached) return { data: cached.body, fromCache: true, stale: true }
      throw err
    }
  }

  /** Fetch with exponential backoff on 5xx (max BUNPRO.maxRetries); 4xx throws at once. */
  private async fetchWithRetry<T>(url: string): Promise<T> {
    let attempt = 0
    // total tries = 1 + maxRetries
    for (;;) {
      await acquireSlot()
      const res = await this.fetchImpl(url, {
        method: 'GET',
        headers: this.headers(),
      })

      if (res.ok) return (await res.json()) as T

      const status = res.status
      const isServerError = status >= 500 && status <= 599
      if (isServerError && attempt < BUNPRO.maxRetries) {
        const backoff = BUNPRO.backoffBaseMs * 2 ** attempt
        attempt += 1
        await delay(backoff)
        continue
      }

      throw new BunproApiError(
        `Bunpro request failed with ${status}`,
        status,
        redactUrl(url),
      )
    }
  }

  /** Auth header (token from env at call time) + UA. Token never logged. */
  private headers(): Record<string, string> {
    const token = process.env.BUNPRO_API_TOKEN ?? ''
    return {
      Authorization: `Bearer ${token}`,
      'User-Agent': BUNPRO.userAgent,
      Accept: 'application/json',
    }
  }

  /**
   * Build a full URL with the auth param. The token is NOT in the URL — it rides
   * in the Authorization header — so the URL (and thus the cache key) is always
   * token-free.
   */
  private buildUrl(pathname: string, params: Record<string, string> = {}): string {
    const url = new URL(BUNPRO.baseUrl + pathname)
    url.searchParams.set(BUNPRO.authParam, 'true')
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
    return url.toString()
  }

  // --- disk cache (DECISIONS D-10) -----------------------------------------

  private cachePath(key: string): string {
    return path.join(this.cacheDir, `${key}.json`)
  }

  private async readCache<T>(key: string): Promise<CacheEntry<T> | null> {
    try {
      const raw = await readFile(this.cachePath(key), 'utf8')
      return JSON.parse(raw) as CacheEntry<T>
    } catch {
      return null
    }
  }

  private async writeCache<T>(key: string, entry: CacheEntry<T>): Promise<void> {
    await mkdir(this.cacheDir, { recursive: true })
    await writeFile(this.cachePath(key), JSON.stringify(entry), 'utf8')
  }
}

// ---------------------------------------------------------------------------
// Cache key / url redaction helpers
// ---------------------------------------------------------------------------

/**
 * Deterministic, filesystem-safe cache key from a URL. The URL never contains the
 * token (it's a header), so the key is token-free by construction. We include a
 * sanitized, human-readable prefix plus a hash for uniqueness/length safety.
 */
export function cacheKeyFor(url: string): string {
  const u = new URL(url)
  const readable = `${u.pathname}${u.search}`
    .replace(/^\/+/, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 80)
  const hash = createHash('sha256').update(`${u.pathname}${u.search}`).digest('hex').slice(0, 16)
  return `${readable}__${hash}`
}

/** Defensive: redact the auth-param value in case a URL is ever surfaced. */
export function redactUrl(url: string): string {
  try {
    const u = new URL(url)
    if (u.searchParams.has(BUNPRO.authParam)) u.searchParams.set(BUNPRO.authParam, 'true')
    return u.toString()
  } catch {
    return url
  }
}

// ---------------------------------------------------------------------------
// Shared singleton (all Bunpro access goes through this)
// ---------------------------------------------------------------------------

let shared: BunproClient | null = null

/** The process-wide shared client. Throttle state is global regardless. */
export function getBunproClient(): BunproClient {
  if (!shared) shared = new BunproClient()
  return shared
}
