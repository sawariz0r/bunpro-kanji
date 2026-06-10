import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { describe, it, beforeAll, expect } from 'vitest'

let payload: Payload

const collections = ['vocab', 'kanji', 'anchors', 'kanjiCards', 'reviewLogs', 'syncRuns'] as const

describe('domain collections', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  it.each(collections)('registers and queries the %s collection', async (collection) => {
    expect(payload.collections[collection]).toBeDefined()
    const result = await payload.find({ collection })
    expect(typeof result.totalDocs).toBe('number')
  })
})
