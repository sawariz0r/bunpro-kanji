import { mkdtemp, rm, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BUNPRO } from '@/config'
import { BunproApiError } from './errors'
import { BunproClient, cacheKeyFor, __resetThrottleForTests } from './client'

const TOKEN = 'super-secret-token-value-xyz'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

let cacheDir: string

beforeEach(async () => {
  cacheDir = await mkdtemp(path.join(tmpdir(), 'bunpro-cache-'))
  process.env.BUNPRO_API_TOKEN = TOKEN
  // The throttle is a process-global singleton; reset it so tests don't inherit
  // an accumulated min-gap timestamp from a prior test.
  __resetThrottleForTests()
})

afterEach(async () => {
  await rm(cacheDir, { recursive: true, force: true })
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function makeClient(fetchImpl: typeof fetch): BunproClient {
  return new BunproClient({ fetch: fetchImpl, cacheDir })
}

describe('auth + headers', () => {
  it('appends the auth param and sends Bearer token + UA, without leaking the token into the URL', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true })) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    await client.user({ fresh: true })

    const [calledUrl, init] = (fetchMock as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(String(calledUrl)).toContain(`${BUNPRO.authParam}=true`)
    expect(String(calledUrl)).not.toContain(TOKEN)

    const headers = (init as RequestInit).headers as Record<string, string>
    expect(headers.Authorization).toBe(`Bearer ${TOKEN}`)
    expect(headers['User-Agent']).toBe(BUNPRO.userAgent)
  })

  it('reads the token from env at call time', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({})) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    process.env.BUNPRO_API_TOKEN = 'rotated-token'
    await client.user({ fresh: true })

    const init = (fetchMock as ReturnType<typeof vi.fn>).mock.calls[0][1] as RequestInit
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer rotated-token')
  })
})

describe('level validation', () => {
  it('throws on an invalid level without fetching', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({})) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    await expect(
      // @ts-expect-error — intentionally invalid level
      client.srsLevelDetails('burned', 1, { fresh: true }),
    ).rejects.toBeInstanceOf(BunproApiError)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('throttle', () => {
  it('spaces consecutive request starts by >= throttleMs', async () => {
    vi.useFakeTimers()
    const startTimes: number[] = []
    const fetchMock = vi.fn(async () => {
      startTimes.push(Date.now())
      return jsonResponse({})
    }) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    const p1 = client.user({ fresh: true })
    const p2 = client.userDue({ fresh: true })

    // Drain timers + microtasks deterministically (no real sleeping).
    await vi.runAllTimersAsync()
    await Promise.all([p1, p2])

    expect(startTimes).toHaveLength(2)
    expect(startTimes[1] - startTimes[0]).toBeGreaterThanOrEqual(BUNPRO.throttleMs)
  })
})

describe('retry / backoff', () => {
  it('retries on 500 then succeeds on 200', async () => {
    vi.useFakeTimers()
    let calls = 0
    const fetchMock = vi.fn(async () => {
      calls += 1
      return calls === 1 ? jsonResponse({ fail: true }, 500) : jsonResponse({ ok: true })
    }) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    const p = client.userFurigana({ fresh: true })
    await vi.runAllTimersAsync()
    const result = await p

    expect(result).toEqual({ ok: true })
    expect(calls).toBe(2)
  })

  it('throws BunproApiError after exhausting retries on repeated 500s', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn(async () => jsonResponse({ fail: true }, 500)) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    const p = client.userFurigana({ fresh: true })
    const assertion = expect(p).rejects.toMatchObject({
      name: 'BunproApiError',
      status: 500,
    })
    await vi.runAllTimersAsync()
    await assertion

    // 1 initial + maxRetries
    expect(fetchMock).toHaveBeenCalledTimes(1 + BUNPRO.maxRetries)
  })

  it('does not retry on 4xx', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ nope: true }, 404)) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    await expect(client.user({ fresh: true })).rejects.toMatchObject({
      name: 'BunproApiError',
      status: 404,
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('disk cache (D-10)', () => {
  it('serves a second identical request from disk without a second fetch', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ hi: 'there' })) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    const a = await client.userFurigana()
    const b = await client.userFurigana()

    expect(a).toEqual(b)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('{ fresh: true } bypasses the cache read and refetches', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({})) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    await client.userFurigana()
    await client.userFurigana({ fresh: true })

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('fails soft: returns a stale cached copy when a later fetch fails', async () => {
    vi.useFakeTimers()
    let mode: 'ok' | 'fail' = 'ok'
    const fetchMock = vi.fn(async () =>
      mode === 'ok' ? jsonResponse({ v: 1 }) : jsonResponse({}, 500),
    ) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    // Prime the cache.
    await client.userFurigana()

    // Now force fresh fetches to fail; we should get the cached copy back.
    mode = 'fail'
    const p = client.userFurigana({ fresh: true })
    await vi.runAllTimersAsync()
    const result = await p

    expect(result).toEqual({ v: 1 })
  })
})

describe('token never leaks into cache keys or errors', () => {
  it('cache key / filename never contains the token', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({})) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    await client.user()
    const files = await readdir(cacheDir)
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) {
      expect(f).not.toContain(TOKEN)
      const contents = await readFile(path.join(cacheDir, f), 'utf8')
      expect(contents).not.toContain(TOKEN)
    }
  })

  it('cacheKeyFor output is token-free for a fully-built URL', () => {
    const url = `${BUNPRO.baseUrl}/user?${BUNPRO.authParam}=true`
    const key = cacheKeyFor(url)
    expect(key).not.toContain(TOKEN)
    expect(key).toMatch(/^[a-zA-Z0-9._-]+$/)
  })

  it('thrown BunproApiError message + url never contain the token', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({}, 404)) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    try {
      await client.user({ fresh: true })
      throw new Error('should have thrown')
    } catch (err) {
      expect(err).toBeInstanceOf(BunproApiError)
      const e = err as BunproApiError
      expect(e.message).not.toContain(TOKEN)
      expect(e.url).not.toContain(TOKEN)
      expect(`${e.message} ${e.url} ${e.stack ?? ''}`).not.toContain(TOKEN)
    }
  })
})

describe('iterateSrsLevel', () => {
  it('paginates via pagy.next until null', async () => {
    const pages: Record<number, unknown> = {
      1: { reviews: { data: [{ id: '1' }], included: [] }, pagy: { next: 2 } },
      2: { reviews: { data: [{ id: '2' }], included: [] }, pagy: { next: null } },
    }
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const u = new URL(String(input))
      const page = Number(u.searchParams.get('page'))
      return jsonResponse(pages[page])
    }) as unknown as typeof fetch
    const client = makeClient(fetchMock)

    const collected = []
    for await (const page of client.iterateSrsLevel('beginner')) {
      collected.push(page)
    }

    expect(collected).toHaveLength(2)
    expect(collected[0].pagy.next).toBe(2)
    expect(collected[1].pagy.next).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
