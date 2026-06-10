/**
 * Run a full LIVE sync against the Bunpro API. This hits the network — the
 * orchestrator runs it (M1-05), not subagents. Usage: `pnpm sync`.
 */
import 'dotenv/config'

import { runSync } from '@/lib/sync'

async function main() {
  const { counts, syncRunId } = await runSync('manual')
  console.log('Sync complete (SyncRun %s):', syncRunId)
  console.table(counts)
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Sync failed:', err)
    process.exit(1)
  })
