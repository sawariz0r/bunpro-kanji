/**
 * Seed the dev DB from `fixtures/` (offline, no network). Idempotent — run as
 * many times as you like. Usage: `pnpm seed`.
 */
import 'dotenv/config'

import { seedFromFixtures } from '@/lib/sync'

async function main() {
  const { counts, syncRunId } = await seedFromFixtures()
  console.log('Seed complete (SyncRun %s):', syncRunId)
  console.table(counts)
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err)
    process.exit(1)
  })
