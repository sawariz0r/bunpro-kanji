import { Card } from '../_ui/primitives'
import { getSettings, getSyncStatus, getTokenStatus } from './actions'
import { SettingsForm } from './SettingsForm'
import { SyncPanel } from './SyncPanel'

export const metadata = { title: 'Settings · Ashiba' }
export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const [settings, syncStatus, token] = await Promise.all([
    getSettings(),
    getSyncStatus(),
    getTokenStatus(),
  ])

  return (
    <div className="anim-rise mx-auto max-w-2xl">
      <header className="mb-10">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[var(--color-faint)]">
          足場 · Ashiba
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Settings</h1>
      </header>

      <div className="flex flex-col gap-6">
        <Card className="p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">
            Study
          </h2>
          <SettingsForm initial={settings} />
        </Card>

        <Card className="p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">
            Sync
          </h2>
          <SyncPanel initial={syncStatus} />
        </Card>

        <Card className="p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">
            Bunpro connection
          </h2>
          <div className="mt-4 flex items-center gap-2.5 text-sm">
            <span
              aria-hidden
              className="h-2 w-2 rounded-full"
              style={{
                background: token.present ? 'var(--color-correct)' : 'var(--color-faint)',
              }}
            />
            <span className={token.present ? '' : 'text-[var(--color-muted)]'}>
              {token.present ? 'Token configured' : 'No token configured'}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[var(--color-faint)]">
            The API token lives in the server environment and is never displayed here. Bunpro is
            read-only — Ashiba only ingests your vocab reviews and never writes anything back.
          </p>
        </Card>
      </div>
    </div>
  )
}
