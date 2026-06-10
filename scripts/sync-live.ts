/**
 * Run a full LIVE sync against the Bunpro API. This hits the network — the
 * orchestrator runs it (M1-05), not subagents.
 *
 * Usage:
 *   pnpm sync               — manual sync (trigger 'manual')
 *   pnpm sync:cron          — same code path, recorded with trigger 'cron'
 *                             (the Coolify daily scheduled task, docs/DEPLOY.md)
 *   pnpm sync:cron --check  — no network: load config, connect to DB, report
 *                             the last SyncRun, exit 0. Deploy smoke test.
 *
 * Exits non-zero on failure so the scheduler can alert; the app itself keeps
 * serving from the local DB regardless (fail-soft invariant, AGENTS §2.2).
 */
import 'dotenv/config'

import { getPayload } from 'payload'

import config from '@/payload.config'
import { runSync, type SyncTrigger } from '@/lib/sync'

const args = process.argv.slice(2)
const trigger: SyncTrigger = args.includes('--trigger=cron') ? 'cron' : 'manual'

async function check() {
  const payload = await getPayload({ config: await config })
  const last = await payload.find({
    collection: 'syncRuns',
    sort: '-startedAt',
    limit: 1,
    depth: 0,
  })
  const doc = last.docs[0]
  console.log(
    'sync --check ok: DB reachable; last SyncRun: %s',
    doc ? `${doc.startedAt} (${doc.status}, trigger ${doc.trigger})` : 'none',
  )
}

async function main() {
  if (args.includes('--check')) {
    await check()
    return
  }
  const { counts, syncRunId } = await runSync(trigger)
  console.log('Sync complete (SyncRun %s):', syncRunId)
  console.table(counts)
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Sync failed:', err)
    process.exit(1)
  })
