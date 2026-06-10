import { NextResponse } from 'next/server'
import { getPayload } from 'payload'

import config from '@/payload.config'

export const dynamic = 'force-dynamic'

export async function GET() {
  // lastSync is best-effort: health must report ok even if the query fails
  // (fail-soft — serving the app never depends on sync state).
  let lastSync: string | null = null
  try {
    const payload = await getPayload({ config })
    const { docs } = await payload.find({
      collection: 'syncRuns',
      where: { status: { equals: 'success' } },
      sort: '-finishedAt',
      limit: 1,
      depth: 0,
    })
    lastSync = docs[0]?.finishedAt ?? null
  } catch {
    // DB unreachable → still report ok so Coolify doesn't restart-loop the app
  }
  return NextResponse.json({ status: 'ok', lastSync })
}
