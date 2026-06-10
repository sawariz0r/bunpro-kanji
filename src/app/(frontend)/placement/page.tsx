import { ButtonLink } from '../_ui/primitives'
import { PlacementSession } from '../_ui/PlacementSession'
import { getCalibrationQueue } from '../study/actions'

export const metadata = { title: 'Placement · Ashiba' }
export const dynamic = 'force-dynamic'

export default async function PlacementPage() {
  const items = await getCalibrationQueue()

  if (items.length === 0) {
    return (
      <div className="anim-rise mx-auto max-w-lg py-16 text-center">
        <span className="font-kanji mb-6 block text-[clamp(4rem,16vw,7rem)] leading-none text-[var(--color-faint)]">
          済
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Placement done</h1>
        <p className="mt-3 text-[var(--color-muted)]">
          Every seeded kanji has been verified. From here, normal reviews take over.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <ButtonLink href="/reviews" variant="primary">
            Go to Reviews
          </ButtonLink>
          <ButtonLink href="/">Dashboard</ButtonLink>
        </div>
      </div>
    )
  }

  return <PlacementSession items={items} />
}
